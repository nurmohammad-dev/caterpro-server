import { Router } from "express";
import { PaymentController } from "./payment.controller.js";

const router = Router();

// TODO (Auth): Protect payment routes with verifyToken and role/ownership checks
router.get("/", PaymentController.getAllPayments);
router.get("/booking/:bookingId", PaymentController.getPaymentsByBookingId);
router.get("/:id", PaymentController.getPaymentById);
router.post("/create-checkout-session", PaymentController.createCheckoutSession);
router.post("/verify", PaymentController.verifyPayment);

export const paymentRoutes = router;