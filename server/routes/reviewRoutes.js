const express = require("express");

const reviewController = require("../controllers/reviewController.js");
const authController = require("../controllers/authController.js");

const router = express.Router({ mergeParams: true });

router.use(authController.protect, reviewController.checkNestedTour);

router
  .route("/")
  .get(reviewController.getAllReviews)
  // Only a user can create review
  .post(
    authController.restrictTo("user"),
    reviewController.createReview
  );

router
  .route("/:id")
  .get(reviewController.getReview)
  // A user and admin both are allowed to update or delete a review
  .delete(
    authController.restrictTo("admin", "user"),
    reviewController.deleteReview
  )
  .patch(
    authController.restrictTo("admin", "user"),
    reviewController.updateReview
  );

// Keep review validation errors useful in both development and production.
router.use((err, req, res, next) => {
  if (err.name === "ValidationError" || err.name === "CastError") {
    return res.status(400).json({ status: "fail", message: "Invalid review data." });
  }
  if (err.code === 11000) {
    return res.status(409).json({ status: "fail", message: "You already reviewed this tour." });
  }
  next(err);
});

module.exports = router;
