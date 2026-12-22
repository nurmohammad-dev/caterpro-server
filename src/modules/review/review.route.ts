import { Router } from "express";
import {
  optionalAuth,
  requireRoles,
  verifyToken,
} from "../../middlewares/auth.js";
import { ReviewController } from "./review.controller.js";

const router = Router();

// Public routes for homepage testimonials and package details page
router.get("/", optionalAuth, ReviewController.getAllReviews);

// Protected routes for viewing booking review status and managing reviews
router.get(
  "/booking/:bookingId",
  verifyToken,
  ReviewController.getReviewByBookingId
);
router.post(
  "/",
  verifyToken,
  requireRoles("customer"),
  ReviewController.createReview
);
router.delete(
  "/:id",
  verifyToken,
  requireRoles("customer", "admin"),
  ReviewController.deleteReview
);

export const reviewRoutes = router;