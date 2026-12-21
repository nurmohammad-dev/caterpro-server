import type { Request, Response } from "express";
import { isValidObjectId } from "../category/category.service.js";
import type { TMenuItem } from "../package/package.interface.js";
import { PackageService } from "../package/package.service.js";
import {
  ALLOWED_MANAGER_TRANSITIONS,
  type TBookingQuery,
  type TBookingStatus,
  type TPaymentStatus,
} from "./booking.interface.js";
import { BookingService } from "./booking.service.js";

const ALL_BOOKING_STATUSES: TBookingStatus[] = [
  "Pending",
  "Confirmed",
  "Rejected",
  "Cancelled",
  "Preparation",
  "In Progress",
  "Completed",
];

const MANAGER_ACTION_STATUSES: TBookingStatus[] = [
  "Confirmed",
  "Rejected",
  "Preparation",
  "In Progress",
  "Completed",
];

const ALL_PAYMENT_STATUSES: TPaymentStatus[] = [
  "Unpaid",
  "Pending",
  "Paid",
  "Failed",
  "Refunded",
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const getQueryString = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const getAllBookings = async (req: Request, res: Response) => {
  // TODO (Auth): Scope results strictly by req.user role and email once BetterAuth JWT is integrated
  const customerEmail = getQueryString(req.query.customerEmail);
  const managerEmail = getQueryString(req.query.managerEmail);
  const bookingStatusRaw = getQueryString(req.query.bookingStatus);
  const paymentStatusRaw = getQueryString(req.query.paymentStatus);
  const search = getQueryString(req.query.search);
  const eventDateRaw = getQueryString(req.query.eventDate);
  const awaitingPaymentRaw = getQueryString(req.query.awaitingPayment);
  const pageRaw = getQueryString(req.query.page);
  const limitRaw = getQueryString(req.query.limit);

  const query: TBookingQuery = {
    page: 1,
    limit: 10,
  };

  if (customerEmail) query.customerEmail = customerEmail;
  if (managerEmail) query.managerEmail = managerEmail;
  if (search) query.search = search;

  if (bookingStatusRaw) {
    if (!ALL_BOOKING_STATUSES.includes(bookingStatusRaw as TBookingStatus)) {
      res.status(400).json({
        success: false,
        message: "Invalid bookingStatus query value",
      });
      return;
    }
    query.bookingStatus = bookingStatusRaw as TBookingStatus;
  }

  if (paymentStatusRaw) {
    if (!ALL_PAYMENT_STATUSES.includes(paymentStatusRaw as TPaymentStatus)) {
      res.status(400).json({
        success: false,
        message: "Invalid paymentStatus query value",
      });
      return;
    }
    query.paymentStatus = paymentStatusRaw as TPaymentStatus;
  }

  if (eventDateRaw) {
    const parsed = new Date(`${eventDateRaw}T00:00:00.000Z`);
    if (!DATE_ONLY_REGEX.test(eventDateRaw) || Number.isNaN(parsed.getTime())) {
      res.status(400).json({
        success: false,
        message: "eventDate query must be a valid date in YYYY-MM-DD format",
      });
      return;
    }
    query.eventDate = eventDateRaw;
  }

  if (awaitingPaymentRaw === "true") {
    query.awaitingPayment = true;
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

  const { bookings, meta } = await BookingService.getAllBookings(query);

  res.status(200).json({
    success: true,
    message: "Bookings retrieved successfully",
    meta,
    data: bookings,
  });
};

const getBookingById = async (req: Request<{ id: string }>, res: Response) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    res.status(400).json({ success: false, message: "Invalid booking ID" });
    return;
  }

  const booking = await BookingService.getBookingById(id);
  if (!booking) {
    res.status(404).json({ success: false, message: "Booking not found" });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Booking retrieved successfully",
    data: booking,
  });
};

const createBooking = async (req: Request, res: Response) => {
  const body = req.body ?? {};
  const packageId =
    typeof body.packageId === "string" ? body.packageId.trim() : "";
  const eventType =
    typeof body.eventType === "string" ? body.eventType.trim() : "";
  const eventDateRaw =
    typeof body.eventDate === "string" ? body.eventDate.trim() : "";
  const location =
    typeof body.location === "string" ? body.location.trim() : "";
  const specialInstructions =
    typeof body.specialInstructions === "string"
      ? body.specialInstructions.trim()
      : "";
  // TODO (Auth): Read customerEmail and customerName from verified JWT (req.user)
  const customerEmail =
    typeof body.customerEmail === "string"
      ? body.customerEmail.trim().toLowerCase()
      : "";
  const customerName =
    typeof body.customerName === "string" ? body.customerName.trim() : "";
  const guestCount = Number(body.guestCount);

  if (
    !packageId ||
    !eventType ||
    !eventDateRaw ||
    !location ||
    !customerEmail ||
    !customerName
  ) {
    res.status(400).json({
      success: false,
      message:
        "packageId, eventType, eventDate, location, customerName, and customerEmail are required",
    });
    return;
  }

  if (!isValidObjectId(packageId)) {
    res.status(400).json({ success: false, message: "Invalid packageId" });
    return;
  }

  if (!EMAIL_REGEX.test(customerEmail)) {
    res.status(400).json({
      success: false,
      message: "Please provide a valid customerEmail",
    });
    return;
  }

  const eventDate = new Date(eventDateRaw);
  if (Number.isNaN(eventDate.getTime())) {
    res.status(400).json({
      success: false,
      message: "Invalid eventDate format",
    });
    return;
  }

  const startOfTodayUtc = new Date();
  startOfTodayUtc.setUTCHours(0, 0, 0, 0);
  if (eventDate.getTime() < startOfTodayUtc.getTime()) {
    res.status(400).json({
      success: false,
      message: "eventDate cannot be in the past",
    });
    return;
  }

  const pkg = await PackageService.getPackageById(packageId);
  if (!pkg) {
    res.status(404).json({ success: false, message: "Package not found" });
    return;
  }

  if (pkg.isAvailable === false) {
    res.status(400).json({
      success: false,
      message: "This package is currently unavailable for booking",
    });
    return;
  }

  const minGuests = Number(pkg.minGuests);
  if (!Number.isInteger(guestCount) || guestCount < minGuests) {
    res.status(400).json({
      success: false,
      message: `guestCount must be an integer of at least ${minGuests}`,
    });
    return;
  }

  // Always compute total amount strictly from database price (ignore any client-sent price/total)
  const pricePerPerson = Number(pkg.pricePerPerson);
  if (!Number.isFinite(pricePerPerson) || pricePerPerson <= 0) {
    res.status(500).json({
      success: false,
      message: "Package pricing data is invalid",
    });
    return;
  }
  const totalAmount = pricePerPerson * guestCount;

  const menuItems: TMenuItem[] = Array.isArray(pkg.menuItems)
    ? (pkg.menuItems as TMenuItem[])
    : [];

  const managerEmail = String(pkg.managerEmail ?? "");

  const booking = await BookingService.createBooking({
    packageId: pkg._id,
    packageSnapshot: {
      name: String(pkg.name ?? ""),
      categoryName: String(pkg.categoryName ?? ""),
      image: String(pkg.image ?? ""),
      pricePerPerson,
      minGuests,
      menuItems,
      businessName: String(pkg.businessName ?? ""),
      managerEmail,
    },
    customerEmail,
    customerName,
    managerEmail,
    eventType,
    eventDate,
    location,
    guestCount,
    specialInstructions,
    pricePerPerson,
    totalAmount,
  });

  res.status(201).json({
    success: true,
    message: "Booking request submitted successfully",
    data: booking,
  });
};

const cancelBooking = async (req: Request<{ id: string }>, res: Response) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    res.status(400).json({ success: false, message: "Invalid booking ID" });
    return;
  }

  // TODO (Auth): Verify req.user.email owns this booking once BetterAuth JWT is integrated
  const booking = await BookingService.getBookingById(id);
  if (!booking) {
    res.status(404).json({ success: false, message: "Booking not found" });
    return;
  }

  if (booking.bookingStatus !== "Pending") {
    res.status(400).json({
      success: false,
      message: "Only pending bookings can be cancelled",
    });
    return;
  }

  const updated = await BookingService.updateBookingStatus(
    id,
    "Pending",
    "Cancelled"
  );

  if (!updated) {
    res.status(409).json({
      success: false,
      message: "Booking status changed before cancellation. Please refresh.",
    });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Booking cancelled successfully",
    data: updated,
  });
};

const updateBookingStatus = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    res.status(400).json({ success: false, message: "Invalid booking ID" });
    return;
  }

  const body = req.body ?? {};

  // Strictly block manual tampering with payment status or package pricing
  if (
    body.paymentStatus !== undefined ||
    body.pricePerPerson !== undefined ||
    body.totalAmount !== undefined
  ) {
    res.status(400).json({
      success: false,
      message:
        "Payment status, pricePerPerson, and totalAmount cannot be updated manually",
    });
    return;
  }

  const nextStatus =
    typeof body.status === "string"
      ? (body.status.trim() as TBookingStatus)
      : null;

  if (!nextStatus || !MANAGER_ACTION_STATUSES.includes(nextStatus)) {
    res.status(400).json({
      success: false,
      message:
        "status must be one of: Confirmed, Rejected, Preparation, In Progress, Completed",
    });
    return;
  }

  // TODO (Auth): Verify caller is the assigned manager or admin once BetterAuth JWT is integrated
  const booking = await BookingService.getBookingById(id);
  if (!booking) {
    res.status(404).json({ success: false, message: "Booking not found" });
    return;
  }

  const currentStatus = booking.bookingStatus as TBookingStatus;
  const allowedNext = ALLOWED_MANAGER_TRANSITIONS[currentStatus] ?? [];

  if (!allowedNext.includes(nextStatus)) {
    res.status(400).json({
      success: false,
      message:
        allowedNext.length > 0
          ? `Cannot change status from ${currentStatus} to ${nextStatus}. Allowed next: ${allowedNext.join(", ")}`
          : `Booking is already ${currentStatus} and cannot be updated further`,
    });
    return;
  }

  const updated = await BookingService.updateBookingStatus(
    id,
    currentStatus,
    nextStatus
  );

  if (!updated) {
    res.status(409).json({
      success: false,
      message: "Booking status changed concurrently. Please refresh.",
    });
    return;
  }

  res.status(200).json({
    success: true,
    message: `Booking status updated to ${nextStatus}`,
    data: updated,
  });
};

export const BookingController = {
  getAllBookings,
  getBookingById,
  createBooking,
  cancelBooking,
  updateBookingStatus,
};