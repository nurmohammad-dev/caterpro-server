import type { ObjectId } from "mongodb";

export type TReviewSortOption = "latest" | "highest";

export type TReview = {
  bookingId: ObjectId;
  packageId: ObjectId;
  packageName: string;
  managerEmail: string;
  customerEmail: string;
  customerName: string;
  rating: number;
  comment: string;
  createdAt: Date;
  updatedAt: Date;
};

export type TReviewCreatePayload = Omit<TReview, "createdAt" | "updatedAt">;

export type TReviewQuery = {
  packageId?: string;
  managerEmail?: string;
  customerEmail?: string;
  minRating?: number;
  sort?: TReviewSortOption;
  includeCustomerEmail?: boolean;
  page: number;
  limit: number;
};