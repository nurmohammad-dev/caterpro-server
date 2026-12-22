export type TMonthlyRevenuePoint = {
  month: string;
  label: string;
  revenue: number;
  transactions: number;
};

export type TStatusBreakdownItem = {
  status: string;
  count: number;
  totalAmount: number;
};

export type TCategoryBreakdownItem = {
  categoryName: string;
  bookingsCount: number;
  revenue: number;
};

export type TProviderRevenueItem = {
  provider: string;
  totalAmount: number;
  transactions: number;
};

export type TTopPackageItem = {
  packageId: string;
  packageName: string;
  categoryName: string;
  bookingsCount: number;
  completedCount: number;
  paidRevenue: number;
};

export type TMonthlyBucketRow = {
  _id: string;
  revenue: number;
  transactions: number;
};

export type TReviewSummary = {
  totalReviews: number;
  averageRating: number;
};