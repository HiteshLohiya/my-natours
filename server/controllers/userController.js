const { imageUpload, jpeg } = require("../utils/imageUpload");
const { writeFile } = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const User = require("../models/userModel.js");
const catchAsync = require("../utils/catchAsync.js");
const AppError = require("../utils/appError.js");
const factory = require("./handlerFactory.js");

exports.uploadUserPhoto = imageUpload([{ name: "photo", maxCount: 1 }]);

exports.resizeUserPhoto = catchAsync(async (req, res, next) => {
  const photo = req.files?.photo?.[0];
  if (photo) {
    const filename = `user-${randomUUID()}.jpeg`;
    await writeFile(path.join(__dirname, "../public/img/users", filename), await jpeg(photo.buffer, 500, 500));
    req.file = { filename };
  }
  next();
});

// ...allowedFields will create an array of the fields we pass in as an argument
const filterObj = (obj, ...allowedFields) => {
  const newObj = {};
  Object.keys(obj).forEach((el) => {
    if (allowedFields.includes(el)) {
      newObj[el] = obj[el];
    }
  });
  return newObj;
};

exports.getMe = (req, res) => {
  res.set("Cache-Control", "no-store").json({ status: "success", data: { data: req.user.profile() } });
};

// This middleare function is for loggedIn users to update their details
exports.updateMe = catchAsync(async (req, res, next) => {
  // 1) Create error if user posts password data
  if (req.body.password || req.body.passwordConfirm) {
    return next(
      new AppError(
        "Please use /updateMyPassword for updating the password",
        400
      )
    );
  }

  // 2) Update the user document
  const filteredData = filterObj(req.body, "name", "email");
  // Till now we only allowed the name and email to be uploaded, now we will also allow the images to be uploaded
  // We only store the filename to our db
  if (req.file) filteredData.photo = req.file.filename;

  const updatedUser = await User.findByIdAndUpdate(req.user.id, filteredData, {
    new: true,
    runValidators: true,
  });
  res.status(200).json({
    status: "success",
    data: {
      user: updatedUser.profile(),
    },
  });
});

exports.deleteMe = catchAsync(async (req, res, next) => {
  await User.findByIdAndUpdate(req.user.id, { active: false });

  res.status(204).json({
    status: "success",
    data: null,
  });
});

exports.createUser = (req, res) => {
  res.status(500).json({
    status: "error",
    message: "Not defined, Please use /signup instead",
  });
};

// Do not Attempt to update the passwords with updateUser use /updateMyPassword for updating the password.
exports.getAllUsers = factory.getAll(User);
exports.getUser = factory.getOne(User);
exports.updateUser = catchAsync(async (req, res, next) => {
  const fields = ["name", "email", "role"];
  if (!Object.keys(req.body).length || Object.keys(req.body).some(key => !fields.includes(key))) {
    return next(new AppError("Only name, email and role may be changed here.", 400));
  }
  const user = await User.findByIdAndUpdate(req.params.id, { $set: filterObj(req.body, ...fields) },
    { new: true, runValidators: true });
  if (!user) return next(new AppError("User not found.", 404));
  res.json({ status: "success", data: { data: user.profile() } });
});
exports.deleteUser = catchAsync(async (req, res) => {
  const user = await User.findByIdAndUpdate(req.params.id, { $set: { active: false } });
  if (!user) throw new AppError("User not found.", 404);
  res.status(204).end();
});
