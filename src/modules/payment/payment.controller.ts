import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import Stripe from "stripe";
import { env } from "../../config/env.js";
import { BookingService } from "../booking/booking.service.js";
import { isValidObjectId } from "../category/category.service.js";
import type {
  TPaymentProvider,
  TPaymentQuery,
  TPaymentStatus,
} from "./payment.interface.js";
import { PaymentService } from "./payment.service.js";

const ALL_PAYMENT_STATUSES: TPaymentStatus[] = [
  "Pending",
  "Paid",
  "Failed",
  "Refunded",
];

const ALL_PROVIDERS: TPaymentProvider[] = ["stripe", "sslcommerz"];

const getQueryString = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const getAllPayments = async (req: Request, res: Response) => {
  if (!req.user) {
    res
      .status(401)
      .json({ success: false, message: "Authentication required" });
    return;
  }

  const customerEmailParam = getQueryString(req.query.customerEmail);
  const managerEmailParam = getQueryString(req.query.managerEmail);
  const bookingId = getQueryString(req.query.bookingId);
  const statusRaw = getQueryString(req.query.status);
  const providerRaw = getQueryString(req.query.provider);
  const search = getQueryString(req.query.search);
  const pageRaw = getQueryString(req.query.page);
  const limitRaw = getQueryString(req.query.limit);

  const query: TPaymentQuery = {
    page: 1,
    limit: 10,
  };

  // Scope payment history strictly by authenticated role
  if (req.user.role === "customer") {
    query.customerEmail = req.user.email;
  } else if (req.user.role === "manager") {
    query.managerEmail = req.user.email;
    if (customerEmailParam) query.customerEmail = customerEmailParam;
  } else {
    if (customerEmailParam) query.customerEmail = customerEmailParam;
    if (managerEmailParam) query.managerEmail = managerEmailParam;
  }

  if (search) query.search = search;

  if (bookingId) {
    if (!isValidObjectId(bookingId)) {
      res.status(400).json({
        success: false,
        message: "Invalid bookingId query value",
      });
      return;
    }
    query.bookingId = bookingId;
  }

  if (statusRaw) {
    if (!ALL_PAYMENT_STATUSES.includes(statusRaw as TPaymentStatus)) {
      res.status(400).json({
        success: false,
        message: "Invalid status query value",
      });
      return;
    }
    query.status = statusRaw as TPaymentStatus;
  }

  if (providerRaw) {
    if (!ALL_PROVIDERS.includes(providerRaw as TPaymentProvider)) {
      res.status(400).json({
        success: false,
        message: "Invalid provider query value",
      });
      return;
    }
    query.provider = providerRaw as TPaymentProvider;
  }

  if (pageRaw !== "") {
    const parsedPage = Number.parseInt(pageRaw, 10);
    if (Number.isFinite(parsedPage) && parsedPage >= 1) {
      query.page = parsedPage;
    }
  }

  if (limitRaw !== "") {
    const parsedLimit = Number.parseInt(limitRaw, 10);
    if (Number.isFinite(parsedLimit) && parsedLimit >= 1) {
      query.limit = Math.min(parsedLimit, 50);
    }
  }

  const { payments, summary, meta } = await PaymentService.getAllPayments(query);

  res.status(200).json({
    success: true,
    message: "Payments retrieved successfully",
    summary,
    meta,
    data: payments,
  });
};

const getPaymentById = async (req: Request<{ id: string }>, res: Response) => {
  if (!req.user) {
    res
      .status(401)
      .json({ success: false, message: "Authentication required" });
    return;
  }

  const { id } = req.params;
  if (!isValidObjectId(id)) {
    res.status(400).json({ success: false, message: "Invalid payment ID" });
    return;
  }

  const payment = await PaymentService.getPaymentById(id);
  if (!payment) {
    res.status(404).json({ success: false, message: "Payment not found" });
    return;
  }

  const isAdmin = req.user.role === "admin";
  const isCustomerOwner =
    String(payment.customerEmail ?? "").toLowerCase() === req.user.email;
  const isAssignedManager =
    req.user.role === "manager" &&
    String(payment.managerEmail ?? "").toLowerCase() === req.user.email;

  if (!isAdmin && !isCustomerOwner && !isAssignedManager) {
    res.status(403).json({
      success: false,
      message: "Forbidden: you do not have access to this payment record",
    });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Payment retrieved successfully",
    data: payment,
  });
};

const getPaymentsByBookingId = async (
  req: Request<{ bookingId: string }>,
  res: Response
) => {
  if (!req.user) {
    res
      .status(401)
      .json({ success: false, message: "Authentication required" });
    return;
  }

  const { bookingId } = req.params;
  if (!isValidObjectId(bookingId)) {
    res.status(400).json({ success: false, message: "Invalid bookingId" });
    return;
  }

  const booking = await BookingService.getBookingById(bookingId);
  if (!booking) {
    res.status(404).json({ success: false, message: "Booking not found" });
    return;
  }

  const isAdmin = req.user.role === "admin";
  const isCustomerOwner =
    String(booking.customerEmail ?? "").toLowerCase() === req.user.email;
  const isAssignedManager =
    req.user.role === "manager" &&
    String(booking.managerEmail ?? "").toLowerCase() === req.user.email;

  if (!isAdmin && !isCustomerOwner && !isAssignedManager) {
    res.status(403).json({
      success: false,
      message: "Forbidden: you do not have access to payments for this booking",
    });
    return;
  }

  const payments = await PaymentService.getPaymentsByBookingId(bookingId);

  res.status(200).json({
    success: true,
    message: "Booking payments retrieved successfully",
    data: payments,
  });
};

const createCheckoutSession = async (req: Request, res: Response) => {
  if (!req.user) {
    res
      .status(401)
      .json({ success: false, message: "Authentication required" });
    return;
  }

  const body = req.body ?? {};
  const bookingId =
    typeof body.bookingId === "string" ? body.bookingId.trim() : "";

  if (!bookingId) {
    res.status(400).json({
      success: false,
      message: "bookingId is required",
    });
    return;
  }

  if (!isValidObjectId(bookingId)) {
    res.status(400).json({ success: false, message: "Invalid bookingId" });
    return;
  }

  if (!env.STRIPE_SECRET_KEY) {
    res.status(500).json({
      success: false,
      message: "STRIPE_SECRET_KEY is not configured in server .env",
    });
    return;
  }

  const booking = await BookingService.getBookingById(bookingId);
  if (!booking) {
    res.status(404).json({ success: false, message: "Booking not found" });
    return;
  }

  if (String(booking.customerEmail ?? "").toLowerCase() !== req.user.email) {
    res.status(403).json({
      success: false,
      message: "Forbidden: you can only pay for your own bookings",
    });
    return;
  }

  if (booking.bookingStatus !== "Completed") {
    res.status(400).json({
      success: false,
      message: "Payment is only available after the event is marked Completed",
    });
    return;
  }

  const existingPaid = await PaymentService.getPaidPaymentByBookingId(bookingId);
  if (booking.paymentStatus === "Paid" || existingPaid) {
    res.status(409).json({
      success: false,
      message: "This booking has already been paid",
    });
    return;
  }

  // Always derive the payment amount from the booking document stored in MongoDB
  const amount = Number(booking.totalAmount);
  const unitAmount = Math.round(amount * 100);
  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !Number.isSafeInteger(unitAmount)
  ) {
    res.status(500).json({
      success: false,
      message: "Stored booking amount is invalid",
    });
    return;
  }

  const packageIdStr = String(booking.packageId ?? "");
  if (!isValidObjectId(packageIdStr)) {
    res.status(500).json({
      success: false,
      message: "Booking package reference is invalid",
    });
    return;
  }

  const snapshot = (booking.packageSnapshot ?? {}) as Record<string, unknown>;
  const packageName = String(snapshot.name ?? "CaterPro Catering Booking");
  const customerEmail = req.user.email;
  const customerName = String(booking.customerName ?? req.user.name);
  const managerEmail = String(booking.managerEmail ?? "");
  const currency = env.STRIPE_CURRENCY || "bdt";
  const transactionId = `TXN-${randomUUID()}`;

  const pendingPayment = await PaymentService.createPendingPayment({
    bookingId: booking._id,
    packageId: new ObjectId(packageIdStr),
    packageName,
    customerEmail,
    customerName,
    managerEmail,
    amount,
    currency,
    provider: "stripe",
    transactionId,
    stripeSessionId: "",
  });

  let session: Stripe.Checkout.Session;
  try {
    session = await PaymentService.createStripeCheckoutSession({
      paymentId: pendingPayment._id.toString(),
      bookingId: booking._id.toString(),
      transactionId,
      packageName,
      customerEmail,
      managerEmail,
      amount,
      currency,
    });
  } catch (error) {
    await PaymentService.markPaymentFailed(pendingPayment._id);
    if (error instanceof Stripe.errors.StripeInvalidRequestError) {
      res.status(400).json({
        success: false,
        message: error.message,
      });
      return;
    }
    throw error;
  }

  await PaymentService.attachStripeSession(
    pendingPayment._id,
    booking._id,
    session.id
  );

  res.status(201).json({
    success: true,
    message: "Stripe checkout session created successfully",
    data: {
      paymentId: pendingPayment._id,
      sessionId: session.id,
      checkoutUrl: session.url,
      transactionId,
      amount,
      currency,
      provider: "stripe",
    },
  });
};

const verifyPayment = async (req: Request, res: Response) => {
  if (!req.user) {
    res
      .status(401)
      .json({ success: false, message: "Authentication required" });
    return;
  }

  const body = req.body ?? {};
  const sessionId =
    typeof body.sessionId === "string" ? body.sessionId.trim() : "";

  if (!sessionId || !sessionId.startsWith("cs_")) {
    res.status(400).json({
      success: false,
      message: "A valid Stripe sessionId is required",
    });
    return;
  }

  if (!env.STRIPE_SECRET_KEY) {
    res.status(500).json({
      success: false,
      message: "STRIPE_SECRET_KEY is not configured in server .env",
    });
    return;
  }

  let session: Stripe.Checkout.Session;
  try {
    session = await PaymentService.retrieveStripeSession(sessionId);
  } catch (error) {
    if (error instanceof Stripe.errors.StripeInvalidRequestError) {
      res.status(400).json({
        success: false,
        message: error.message,
      });
      return;
    }
    throw error;
  }

  // Ensure customers can only verify their own Stripe checkout session
  const metadataCustomerEmail = (session.metadata?.customerEmail ?? "")
    .trim()
    .toLowerCase();
  const sessionCustomerEmail = (session.customer_email ?? "")
    .trim()
    .toLowerCase();
  const ownerEmail = metadataCustomerEmail || sessionCustomerEmail;

  if (
    req.user.role !== "admin" &&
    (!ownerEmail || ownerEmail !== req.user.email)
  ) {
    res.status(403).json({
      success: false,
      message: "Forbidden: you can only verify your own payment session",
    });
    return;
  }

  const result = await PaymentService.finalizePaidSession(session);
  if (!result.ok) {
    res.status(result.status).json({
      success: false,
      message: result.message,
    });
    return;
  }

  res.status(200).json({
    success: true,
    message: result.alreadyPaid
      ? "Payment was already verified"
      : "Payment verified and completed successfully",
    data: result.payment,
  });
};

const handleStripeWebhook = async (req: Request, res: Response) => {
  if (!env.STRIPE_WEBHOOK_SECRET) {
    res.status(500).json({
      success: false,
      message: "STRIPE_WEBHOOK_SECRET is not configured in server .env",
    });
    return;
  }

  const signature = req.headers["stripe-signature"];
  if (typeof signature !== "string" || !signature) {
    res.status(400).json({
      success: false,
      message: "Missing stripe-signature header",
    });
    return;
  }

  if (!Buffer.isBuffer(req.body)) {
    res.status(400).json({
      success: false,
      message: "Webhook requires raw request body buffer",
    });
    return;
  }

  let event: Stripe.Event;
  try {
    event = PaymentService.constructWebhookEvent(req.body, signature);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Invalid webhook signature";
    res.status(400).json({ success: false, message });
    return;
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.payment_status === "paid") {
        const result = await PaymentService.finalizePaidSession(session);
        if (!result.ok && result.status !== 404) {
          console.error(
            "Stripe webhook failed to finalize paid session:",
            result.message
          );
        }
      }
      break;
    }
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object as Stripe.Checkout.Session;
      const result = await PaymentService.finalizePaidSession(session);
      if (!result.ok && result.status !== 404) {
        console.error(
          "Stripe webhook failed to finalize async payment:",
          result.message
        );
      }
      break;
    }
    case "checkout.session.async_payment_failed": {
      const session = event.data.object as Stripe.Checkout.Session;
      await PaymentService.markSessionFailed(session.id, "Failed");
      break;
    }
    case "checkout.session.expired": {
      const session = event.data.object as Stripe.Checkout.Session;
      await PaymentService.markSessionFailed(session.id, "Unpaid");
      break;
    }
    default:
      break;
  }

  res.status(200).json({ received: true });
};

export const PaymentController = {
  getAllPayments,
  getPaymentById,
  getPaymentsByBookingId,
  createCheckoutSession,
  verifyPayment,
  handleStripeWebhook,
};