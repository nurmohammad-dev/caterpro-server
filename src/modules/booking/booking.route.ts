import { Router } from "express";
import {
  requireRoles,
  verifyManagerOrAdmin,
  verifyToken,
} from "../../middlewares/auth.js";
import { BookingController } from "./booking.controller.js";

const router = Router();

// All booking routes require a verified Better Auth JWT
router.get("/", verifyToken, BookingController.getAllBookings);
router.get("/:id", verifyToken, BookingController.getBookingById);
router.post(
  "/",
  verifyToken,
  requireRoles("customer"),
  BookingController.createBooking
);
router.patch(
  "/:id/cancel",
  verifyToken,
  requireRoles("customer", "admin"),
  BookingController.cancelBooking
);
router.patch(
  "/:id/status",
  verifyToken,
  verifyManagerOrAdmin,
  BookingController.updateBookingStatus
);

export const bookingRoutes = router;