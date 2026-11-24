const crypto = require("crypto");
const { promisify } = require("util");
const jwt = require("jsonwebtoken");
const User = require("./../models/userModel");
const catchAsync = require("./../utils/catchAsync");
const AppError = require("./../utils/appError");
const Email = require("./../utils/email");

const signToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  });
};

function cookieOptions() {
  return { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" };
}

const createSendToken = (user, statusCode, res) => {
  const token = signToken(user._id);
  res.cookie("jwt", token, {
    ...cookieOptions(),
    expires: new Date(Math.min(jwt.decode(token).exp * 1000,
      Date.now() + (process.env.JWT_COOKIE_EXPIRES_IN || 90) * 86400000)),
  });
  res.status(statusCode).json({ status: "success", data: { user: user.profile() } });
};

// Best-effort delivery. Bound concurrent SMTP work within this process.
let welcomeInFlight = 0;
async function sendWelcome(user, url) {
  if (welcomeInFlight >= 4) {
    console.warn("Welcome email skipped: delivery is busy.");
    return;
  }
  welcomeInFlight++;
  try { await new Email(user, url).sendWelcome(); }
  finally { welcomeInFlight--; }
}

exports.signup = catchAsync(async (req, res, next) => {
  const newUser = await User.create({
    name: req.body.name,
    email: req.body.email,
    password: req.body.password,
    passwordConfirm: req.body.passwordConfirm,
  });

  createSendToken(newUser, 201, res);
  const url = `${process.env.CLIENT_URL || "http://localhost:5173"}/me`;
  sendWelcome(newUser, url).catch(() => console.error("Welcome email delivery failed."));

});

exports.login = catchAsync(async (req, res, next) => {
  const { email, password } = req.body;

  // 1) Check if email and password exist
  if (!email || !password) {
    return next(new AppError("Please provide email and password!", 400));
  }
  // 2) Check if user exists && password is correct
  const user = await User.findOne({ email }).select("+password");

  if (!user || !(await user.correctPassword(password, user.password))) {
    return next(new AppError("Incorrect email or password", 401));
  }

  // 3) If everything ok, send token to client
  createSendToken(user, 200, res);
});

exports.logout = (req, res) => {
  res.clearCookie("jwt", cookieOptions());
  res.status(200).json({ status: "success" });
};

exports.protect = catchAsync(async (req, res, next) => {
  // 1) Getting token and check of it's there
  const bearer = /^Bearer ([^ ]+)$/i.exec(req.headers.authorization || "");
  const token = req.cookies?.jwt || bearer?.[1];
  if (!token) {
    return next(
      new AppError("You are not logged in! Please log in to get access.", 401)
    );
  }

  // 2) Verification token
  let decoded;
  try {
    decoded = await promisify(jwt.verify)(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError) return next(new AppError("Session expired or invalid.", 401));
    throw err;
  }

  // 3) Check if user still exists
  const currentUser = await User.findById(decoded.id);
  if (!currentUser) {
    return next(
      new AppError(
        "The user belonging to this token does no longer exist.",
        401
      )
    );
  }

  // 4) Check if user changed password after the token was issued
  if (currentUser.changedPasswordAfter(decoded.iat)) {
    return next(
      new AppError("User recently changed password! Please log in again.", 401)
    );
  }

  // GRANT ACCESS TO PROTECTED ROUTE
  req.user = currentUser;
  res.locals.user = currentUser;
  next();
});

// Only for rendered pages, no errors!
exports.isLoggedIn = async (req, res, next) => {
  if (req.cookies.jwt) {
    try {
      // 1) verify token
      const decoded = await promisify(jwt.verify)(
        req.cookies.jwt,
        process.env.JWT_SECRET
      );

      // 2) Check if user still exists
      const currentUser = await User.findById(decoded.id);
      if (!currentUser) {
        return next();
      }

      // 3) Check if user changed password after the token was issued
      if (currentUser.changedPasswordAfter(decoded.iat)) {
        return next();
      }

      // THERE IS A LOGGED IN USER
      res.locals.user = currentUser;
      return next();
    } catch (err) {
      return next();
    }
  }
  next();
};

exports.restrictTo = (...roles) => {
  return (req, res, next) => {
    // roles ['admin', 'lead-guide']. role='user'
    if (!roles.includes(req.user.role)) {
      return next(
        new AppError("You do not have permission to perform this action", 403)
      );
    }

    next();
  };
};

async function deliverReset(email) {
  const user = await User.findOne({ email });
  if (!user) return;
  const token = user.createPasswordResetToken();
  const tokenHash = user.passwordResetToken;
  await user.save({ validateBeforeSave: false });
  const url = `${process.env.CLIENT_URL || "http://localhost:5173"}/reset-password/${token}`;
  try {
    await new Email(user, url).sendPasswordReset();
  } catch (err) {
    // A delayed delivery failure must not invalidate a newer reset request.
    await User.updateOne({ _id: user._id, passwordResetToken: tokenHash },
      { $unset: { passwordResetToken: 1, passwordResetExpires: 1 } });
    throw err;
  }
}

exports.forgotPassword = (req, res) => {
  // Acknowledge every request before account lookup and SMTP delivery.
  res.status(200).json({ status: "success", message: "If an account exists, reset instructions will be sent." });
  if (typeof req.body.email === "string") {
    deliverReset(req.body.email.trim().toLowerCase()).catch(() => {
      console.error("Password reset delivery failed.");
    });
  }
};

exports.resetPassword = catchAsync(async (req, res, next) => {
  // 1) Get user based on the token
  const hashedToken = crypto
    .createHash("sha256")
    .update(req.params.token)
    .digest("hex");

  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: Date.now() },
  });

  // 2) If token has not expired, and there is user, set the new password
  if (!user) {
    return next(new AppError("Token is invalid or has expired", 400));
  }
  user.password = req.body.password;
  user.passwordConfirm = req.body.passwordConfirm;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();

  // 3) Update changedPasswordAt property for the user
  // 4) Log the user in, send JWT
  createSendToken(user, 200, res);
});

exports.updatePassword = catchAsync(async (req, res, next) => {
  // 1) Get user from collection
  const user = await User.findById(req.user.id).select("+password");

  // 2) Check if POSTed current password is correct
  if (!(await user.correctPassword(req.body.passwordCurrent, user.password))) {
    return next(new AppError("Your current password is wrong.", 401));
  }

  // 3) If so, update password
  user.password = req.body.password;
  user.passwordConfirm = req.body.passwordConfirm;
  await user.save();
  // User.findByIdAndUpdate will NOT work as intended!

  // 4) Log user in, send JWT
  createSendToken(user, 200, res);
});
