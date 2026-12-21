import type { ObjectId } from "mongodb";
import type { TMenuItem } from "../package/package.interface.js";

export type TBookingStatus =
  | "Pending"
  | "Confirmed"
  | "Rejected"
  | "Cancelled"
  | "Preparation"
  | "In Progress"
  | "Completed";

export type TPaymentStatus =
  | "Unpaid"
  | "Pending"
  | "Paid"
  | "Failed"
  | "Refunded";

export const ALLOWED_MANAGER_TRANSITIONS: Record<
  TBookingStatus,
  TBookingStatus[]
> = {
  Pending: ["Confirmed", "Rejected"],
  Confirmed: ["Preparation"],
  Preparation: ["In Progress"],
  "In Progress": ["Completed"],
  Completed: [],
  Rejected: [],
  Cancelled: [],
};

export type TPackageSnapshot = {
  name: string;
  categoryName: string;
  image: string;
  pricePerPerson: number;
  minGuests: number;
  menuItems: TMenuItem[];
  businessName: string;
  managerEmail: string;
};

export type TStatusHistoryItem = {
  status: TBookingStatus;
  updatedAt: Date;
};

export type TBooking = {
  packageId: ObjectId;
  packageSnapshot: TPackageSnapshot;
  customerEmail: string;
  customerName: string;
  managerEmail: string;
  eventType: string;
  eventDate: Date;
  location: string;
  guestCount: number;
  specialInstructions: string;
  pricePerPerson: number;
  totalAmount: number;
  bookingStatus: TBookingStatus;
  paymentStatus: TPaymentStatus;
  statusHistory: TStatusHistoryItem[];
  createdAt: Date;
  updatedAt: Date;
};

export type TBookingCreatePayload = Omit<
  TBooking,
  | "bookingStatus"
  | "paymentStatus"
  | "statusHistory"
  | "createdAt"
  | "updatedAt"
>;

export type TBookingQuery = {
  customerEmail?: string;
  managerEmail?: string;
  bookingStatus?: TBookingStatus;
  paymentStatus?: TPaymentStatus;
  search?: string;
  eventDate?: string;
  awaitingPayment?: boolean;
  page: number;
  limit: number;
};