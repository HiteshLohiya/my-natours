const express = require("express");
const userController = require("../controllers/userController.js");
const authController = require("../controllers/authController.js");

const { authLimit } = require("../middleware/browserSecurity");
const loginByAccount = authLimit(10, req =>
  typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "invalid-email"
);
const resetLimit = authLimit(5);

const router = express.Router();

router.route("/signup").post(authLimit(5), authController.signup);
router.route("/login").post(authLimit(30), loginByAccount, authController.login);
router.route("/logout").post(authController.logout);

router.route("/forgotPassword").post(resetLimit, authController.forgotPassword);
router.route("/resetPassword/:token").patch(resetLimit, authController.resetPassword);

// Protect all routes after this middlware
router.use(authController.protect);

router.route("/updateMyPassword").patch(authController.updatePassword);

router.route("/me").get(userController.getMe);

// router.route('/updateMe').patch(userController.updateMe);
// Now we will also allow users to upload images
router.patch(
  "/updateMe",
  userController.uploadUserPhoto,
  userController.resizeUserPhoto,
  userController.updateMe
);

router.route("/deleteMe").delete(userController.deleteMe);

router.use(authController.restrictTo("admin"));

router
  .route("/")
  .get(userController.getAllUsers)
  .post(userController.createUser);

router
  .route("/:id")
  .get(userController.getUser)
  .patch(userController.updateUser)
  .delete(userController.deleteUser);

// Mongoose validation errors can include rejected credential values.
router.use((err, req, res, next) => {
  if (err.name === "ValidationError" || err.name === "CastError") {
    return res.status(400).json({ status: "fail", message: "Invalid account information." });
  }
  if (err.code === 11000) {
    return res.status(409).json({ status: "fail", message: "Account information is unavailable." });
  }
  next(err);
});

module.exports = router;
