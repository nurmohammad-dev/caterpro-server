import type { ObjectId } from "mongodb";

export type TPaymentProvider = "stripe" | "sslcommerz";

export type TPaymentStatus = "Pending" | "Paid" | "Failed" | "Refunded";

export type TPayment = {
  bookingId: ObjectId;
  packageId: ObjectId;
  packageName: string;
  customerEmail: string;
  customerName: string;
  managerEmail: string;
  amount: number;
  currency: string;
  provider: TPaymentProvider;
  transactionId: string;
  stripeSessionId: string;
  stripePaymentIntentId: string;
  status: TPaymentStatus;
  paidAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type TPaymentCreatePayload = Omit<
  TPayment,
  "status" | "stripePaymentIntentId" | "paidAt" | "createdAt" | "updatedAt"
>;

export type TPaymentQuery = {
  customerEmail?: string;
  managerEmail?: string;
  bookingId?: string;
  status?: TPaymentStatus;
  provider?: TPaymentProvider;
  search?: string;
  page: number;
  limit: number;
};