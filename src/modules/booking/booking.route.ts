import { Router } from "express";
import { BookingController } from "./booking.controller.js";

const router = Router();

// TODO (Auth): Protect all booking routes with verifyToken and role/ownership checks
router.get("/", BookingController.getAllBookings);
router.get("/:id", BookingController.getBookingById);
router.post("/", BookingController.createBooking);
router.patch("/:id/cancel", BookingController.cancelBooking);
router.patch("/:id/status", BookingController.updateBookingStatus);

export const bookingRoutes = router;