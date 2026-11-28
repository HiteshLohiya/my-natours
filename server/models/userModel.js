const mongoose = require("mongoose");
const validator = require("validator");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Please tell us your name!"],
    // validate: [validator.isAlpha, 'Tour name must only contain characters']
  },
  email: {
    type: String,
    required: [true, "Please provide your email address!"],
    unique: true,
    lowercase: true,
    validate: [validator.isEmail, "Please provide a valid email address!"],
  },
  photo: {
    type: String,
    default: "default.jpg",
  },
  role: {
    type: String,
    enum: ["user", "guide", "lead-guide", "admin"],
    default: "user",
  },
  password: {
    type: String,
    required: [true, "Enter a valid password!"],
    minlength: 8,
    validate: {
      validator: function (value) {
        // Existing bcrypt hashes and legacy login inputs remain compatible.
        return !this.isModified("password") || Buffer.byteLength(value, "utf8") <= 72;
      },
      message: "New passwords must contain at most 72 UTF-8 bytes.",
    },
    select: false, // (We don't want to show password to the client)
  },
  passwordConfirm: {
    type: String,
    required: [true, "Confirm the Password!"],
    // This custom validator only works on .CREATE OR .SAVE!!!
    validate: {
      validator: function (el) {
        return el === this.password;
      },
      message: "Confirm Password does not match your password",
    },
  },
  passwordChangedAt: Date,
  // Absent on legacy accounts until their next password write. Public output is allowlisted.
  credentialVersion: String,
  passwordResetToken: { type: String, select: false },
  passwordResetExpires: { type: Date, select: false },
  active: {
    type: Boolean,
    default: true,
    select: false, // (We don't want to show this to the client)
  },
});

// Public user representations are safe even when callers populate a full user.
userSchema.set("toJSON", { transform: (doc, { _id, name, photo, role }) =>
  ({ _id, name, photo, role }) });
userSchema.methods.profile = function () {
  return { ...this.toJSON(), email: this.email };
};

// DOCUMENT MIDDLEWARE
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) {
    return next();
  }
  // Encrypt the password
  this.password = await bcrypt.hash(this.password, 12);

  this.passwordConfirm = undefined;
  next();
});

userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) {
    return next();
  }

  this.credentialVersion = crypto.randomUUID();
  if (!this.isNew) this.passwordChangedAt = new Date();
  // Evaluate expiry after hashing, at the conditional write boundary.
  if (this.$where?.passwordResetToken) this.$where.passwordResetExpires = { $gt: new Date() };
  next();
});

// A query middleware to only show active users
userSchema.pre(/^find/, function (next) {
  if (!this.options.historical) this.where({ active: { $ne: false } });
  delete this.options.historical;
  next();
});

userSchema.methods.correctPassword = async function (
  candidatePassword,
  userPassword
) {
  // Versioned credentials were set under the byte-limit policy. Legacy hashes
  // cannot reveal their original length, so retain their old comparison rules.
  if (typeof candidatePassword !== "string" ||
      (this.credentialVersion && Buffer.byteLength(candidatePassword, "utf8") > 72)) return false;
  return await bcrypt.compare(candidatePassword, userPassword);
};

userSchema.methods.changedPasswordAfter = function (JWTtimestamp, credentialVersion) {
  if (this.credentialVersion) return credentialVersion !== this.credentialVersion;
  if (this.passwordChangedAt) {
    const changedTimestamp = parseInt(
      this.passwordChangedAt.getTime() / 1000,
      10
    );
    return JWTtimestamp < changedTimestamp;
    // if JWTtimestamp < changedTimestamp is true basically means that the password was changed after the tokken was issued
  }
  return false;
};

userSchema.methods.createPasswordResetToken = function () {
  const resetToken = crypto.randomBytes(32).toString("hex");

  this.passwordResetToken = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");

  this.passwordResetExpires = Date.now() + 10 * 60 * 1000; // setting passwordResetExpires to 10 minutes
  return resetToken;
};

const User = mongoose.model("User", userSchema);

module.exports = User;
