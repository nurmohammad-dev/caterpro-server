import { Router } from "express";
import { requireRoles, verifyToken } from "../../middlewares/auth.js";
import { PaymentController } from "./payment.controller.js";

const router = Router();


router.get("/", verifyToken, PaymentController.getAllPayments);
router.get(
  "/booking/:bookingId",
  verifyToken,
  PaymentController.getPaymentsByBookingId
);
router.get("/:id", verifyToken, PaymentController.getPaymentById);
router.post(
  "/create-checkout-session",
  verifyToken,
  requireRoles("customer"),
  PaymentController.createCheckoutSession
);
router.post(
  "/verify",
  verifyToken,
  requireRoles("customer", "admin"),
  PaymentController.verifyPayment
);

export const paymentRoutes = router;