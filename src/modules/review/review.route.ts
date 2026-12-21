import { Router } from "express";
import { ReviewController } from "./review.controller.js";

const router = Router();

// Public routes for homepage testimonials and package details page
router.get("/", ReviewController.getAllReviews);
router.get("/booking/:bookingId", ReviewController.getReviewByBookingId);

// TODO (Auth): Protect POST and DELETE with verifyToken and role/ownership checks
router.post("/", ReviewController.createReview);
router.delete("/:id", ReviewController.deleteReview);

export const reviewRoutes = router;