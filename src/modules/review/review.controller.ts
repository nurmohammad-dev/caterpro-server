import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { BookingService } from "../booking/booking.service.js";
import { isValidObjectId } from "../category/category.service.js";
import type { TReviewQuery, TReviewSortOption } from "./review.interface.js";
import { ReviewService } from "./review.service.js";

const getQueryString = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const getAllReviews = async (req: Request, res: Response) => {
  const packageId = getQueryString(req.query.packageId);
  const managerEmail = getQueryString(req.query.managerEmail);
  const customerEmailRaw = getQueryString(req.query.customerEmail);
  const mineRaw = getQueryString(req.query.mine);
  const minRatingRaw = getQueryString(req.query.minRating);
  const sortRaw = getQueryString(req.query.sort);
  const pageRaw = getQueryString(req.query.page);
  const limitRaw = getQueryString(req.query.limit);

  const query: TReviewQuery = {
    page: 1,
    limit: 10,
    includeCustomerEmail: req.user?.role === "admin",
  };

  if (packageId) {
    if (!isValidObjectId(packageId)) {
      res.status(400).json({
        success: false,
        message: "Invalid packageId query value",
      });
      return;
    }
    query.packageId = packageId;
  }

  if (managerEmail) {
    query.managerEmail = managerEmail;
  }

  if (mineRaw === "true") {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Authentication required to view your reviews",
      });
      return;
    }
    query.customerEmail = req.user.email;
    query.includeCustomerEmail = true;
  } else if (customerEmailRaw) {
    const requestedEmail = customerEmailRaw.toLowerCase();
    if (
      !req.user ||
      (req.user.role !== "admin" && requestedEmail !== req.user.email)
    ) {
      res.status(403).json({
        success: false,
        message: "Forbidden: you cannot filter reviews by another customer email",
      });
      return;
    }
    query.customerEmail = requestedEmail;
    query.includeCustomerEmail = true;
  }

  if (minRatingRaw !== "") {
    const minRating = Number(minRatingRaw);
    if (!Number.isInteger(minRating) || minRating < 1 || minRating > 5) {
      res.status(400).json({
        success: false,
        message: "minRating must be an integer between 1 and 5",
      });
      return;
    }
    query.minRating = minRating;
  }

  const allowedSorts: TReviewSortOption[] = ["latest", "highest"];
  if (sortRaw && allowedSorts.includes(sortRaw as TReviewSortOption)) {
    query.sort = sortRaw as TReviewSortOption;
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

  const { reviews, summary, meta } = await ReviewService.getAllReviews(query);

  res.status(200).json({
    success: true,
    message: "Reviews retrieved successfully",
    summary,
    meta,
    data: reviews,
  });
};

const getReviewByBookingId = async (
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
      message: "Forbidden: you do not have access to this booking review",
    });
    return;
  }

  const review = await ReviewService.getReviewByBookingId(bookingId);
  if (!review) {
    res.status(404).json({
      success: false,
      message: "No review found for this booking",
    });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Review retrieved successfully",
    data: review,
  });
};

const createReview = async (req: Request, res: Response) => {
  if (!req.user) {
    res
      .status(401)
      .json({ success: false, message: "Authentication required" });
    return;
  }

  const body = req.body ?? {};
  const bookingId =
    typeof body.bookingId === "string" ? body.bookingId.trim() : "";
  const comment = typeof body.comment === "string" ? body.comment.trim() : "";

  if (!bookingId || !comment) {
    res.status(400).json({
      success: false,
      message: "bookingId and comment are required",
    });
    return;
  }

  if (comment.length > 1000) {
    res.status(400).json({
      success: false,
      message: "comment cannot exceed 1000 characters",
    });
    return;
  }

  if (!isValidObjectId(bookingId)) {
    res.status(400).json({ success: false, message: "Invalid bookingId" });
    return;
  }

  if (
    body.rating === undefined ||
    body.rating === null ||
    body.rating === "" ||
    typeof body.rating === "boolean"
  ) {
    res.status(400).json({
      success: false,
      message: "rating must be an integer between 1 and 5",
    });
    return;
  }

  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400).json({
      success: false,
      message: "rating must be an integer between 1 and 5",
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
      message: "Forbidden: you can only review your own bookings",
    });
    return;
  }

  if (booking.bookingStatus !== "Completed") {
    res.status(400).json({
      success: false,
      message: "Reviews can only be submitted for completed bookings",
    });
    return;
  }

  const existingReview = await ReviewService.getReviewByBookingId(bookingId);
  if (existingReview) {
    res.status(409).json({
      success: false,
      message: "A review has already been submitted for this booking",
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

  const created = await ReviewService.createReview({
    bookingId: booking._id,
    packageId: new ObjectId(packageIdStr),
    packageName: String(snapshot.name ?? ""),
    managerEmail: String(booking.managerEmail ?? ""),
    customerEmail: req.user.email,
    customerName: String(booking.customerName ?? req.user.name),
    rating,
    comment,
  });

  res.status(201).json({
    success: true,
    message: "Review submitted successfully",
    data: created,
  });
};

const deleteReview = async (req: Request<{ id: string }>, res: Response) => {
  if (!req.user) {
    res
      .status(401)
      .json({ success: false, message: "Authentication required" });
    return;
  }

  const { id } = req.params;
  if (!isValidObjectId(id)) {
    res.status(400).json({ success: false, message: "Invalid review ID" });
    return;
  }

  const existing = await ReviewService.getReviewById(id);
  if (!existing) {
    res.status(404).json({ success: false, message: "Review not found" });
    return;
  }

  const isAdmin = req.user.role === "admin";
  const isOwner =
    String(existing.customerEmail ?? "").toLowerCase() === req.user.email;

  if (!isAdmin && !isOwner) {
    res.status(403).json({
      success: false,
      message: "Forbidden: you can only delete your own reviews",
    });
    return;
  }

  await ReviewService.deleteReview(id);

  res.status(200).json({
    success: true,
    message: "Review deleted successfully",
    data: { deletedId: id },
  });
};

export const ReviewController = {
  getAllReviews,
  getReviewByBookingId,
  createReview,
  deleteReview,
};