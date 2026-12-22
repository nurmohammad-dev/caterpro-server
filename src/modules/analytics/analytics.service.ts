import type { Document, ObjectId } from "mongodb";
import { getCollections } from "../../config/db.js";
import type {
  TCategoryBreakdownItem,
  TMonthlyBucketRow,
  TMonthlyRevenuePoint,
  TProviderRevenueItem,
  TReviewSummary,
  TStatusBreakdownItem,
  TTopPackageItem,
} from "./analytics.interface.js";

const escapeRegex = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const buildEmailFilter = (field: string, email: string): Document => ({
  [field]: { $regex: `^${escapeRegex(email)}$`, $options: "i" },
});

const getMonthsWindowStart = (months: number): Date => {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1, 0, 0, 0, 0)
  );
};

const getStartOfTodayUtc = (): Date => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  return today;
};

const buildMonthlySeries = (
  months: number,
  rows: TMonthlyBucketRow[]
): TMonthlyRevenuePoint[] => {
  const rowMap = new Map<string, TMonthlyBucketRow>();
  for (const row of rows) {
    rowMap.set(row._id, row);
  }

  const now = new Date();
  const series: TMonthlyRevenuePoint[] = [];

  // Fill every month in the window so frontend charts receive continuous points
  for (let i = months - 1; i >= 0; i--) {
    const pointDate = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1, 0, 0, 0, 0)
    );
    const year = pointDate.getUTCFullYear();
    const monthIndex = pointDate.getUTCMonth();
    const key = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
    const label = pointDate.toLocaleString("en-US", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });

    const match = rowMap.get(key);
    series.push({
      month: key,
      label,
      revenue: Number(match?.revenue ?? 0),
      transactions: Number(match?.transactions ?? 0),
    });
  }

  return series;
};

type TPackageCountsRow = {
  totalPackages: number;
  availablePackages: number;
  featuredPackages: number;
};

type TBookingSummaryRow = {
  totalBookings: number;
  pendingBookings: number;
  confirmedBookings: number;
  activeEventBookings: number;
  completedBookings: number;
  rejectedBookings: number;
  cancelledBookings: number;
  awaitingPaymentCount: number;
  awaitingPaymentAmount: number;
  totalGuestsServed: number;
  grossBookedValue: number;
};

type TBookingFacetResult = {
  bookingSummary: TBookingSummaryRow[];
  bookingStatusBreakdown: TStatusBreakdownItem[];
  categoryBreakdown: TCategoryBreakdownItem[];
  topPackages: Array<Omit<TTopPackageItem, "packageId"> & { packageId: ObjectId }>;
};

type TPaymentSummaryRow = {
  totalTransactions: number;
  paidTransactions: number;
  pendingTransactions: number;
  failedTransactions: number;
  refundedTransactions: number;
  totalRevenue: number;
};

type TPaymentFacetResult = {
  revenueSummary: TPaymentSummaryRow[];
  revenueByProvider: TProviderRevenueItem[];
  monthlyRevenue: TMonthlyBucketRow[];
};

type TReviewAggRow = {
  totalReviews: number;
  averageRating: number;
};

const getPackageCounts = async (filter: Document): Promise<TPackageCountsRow> => {
  const { packagesCollection } = await getCollections();
  const rows = await packagesCollection
    .aggregate<TPackageCountsRow>([
      { $match: filter },
      {
        $group: {
          _id: null,
          totalPackages: { $sum: 1 },
          availablePackages: {
            $sum: { $cond: [{ $eq: ["$isAvailable", true] }, 1, 0] },
          },
          featuredPackages: {
            $sum: { $cond: [{ $eq: ["$isFeatured", true] }, 1, 0] },
          },
        },
      },
    ])
    .toArray();

  const stats = rows[0];
  return {
    totalPackages: Number(stats?.totalPackages ?? 0),
    availablePackages: Number(stats?.availablePackages ?? 0),
    featuredPackages: Number(stats?.featuredPackages ?? 0),
  };
};

const getBookingFacet = async (filter: Document): Promise<TBookingFacetResult> => {
  const { bookingsCollection } = await getCollections();
  const rows = await bookingsCollection
    .aggregate<TBookingFacetResult>([
      { $match: filter },
      {
        $facet: {
          bookingSummary: [
            {
              $group: {
                _id: null,
                totalBookings: { $sum: 1 },
                pendingBookings: {
                  $sum: { $cond: [{ $eq: ["$bookingStatus", "Pending"] }, 1, 0] },
                },
                confirmedBookings: {
                  $sum: { $cond: [{ $eq: ["$bookingStatus", "Confirmed"] }, 1, 0] },
                },
                activeEventBookings: {
                  $sum: {
                    $cond: [
                      {
                        $in: [
                          "$bookingStatus",
                          ["Confirmed", "Preparation", "In Progress"],
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
                completedBookings: {
                  $sum: { $cond: [{ $eq: ["$bookingStatus", "Completed"] }, 1, 0] },
                },
                rejectedBookings: {
                  $sum: { $cond: [{ $eq: ["$bookingStatus", "Rejected"] }, 1, 0] },
                },
                cancelledBookings: {
                  $sum: { $cond: [{ $eq: ["$bookingStatus", "Cancelled"] }, 1, 0] },
                },
                awaitingPaymentCount: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $eq: ["$bookingStatus", "Completed"] },
                          { $ne: ["$paymentStatus", "Paid"] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
                awaitingPaymentAmount: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $eq: ["$bookingStatus", "Completed"] },
                          { $ne: ["$paymentStatus", "Paid"] },
                        ],
                      },
                      "$totalAmount",
                      0,
                    ],
                  },
                },
                totalGuestsServed: {
                  $sum: {
                    $cond: [
                      { $eq: ["$bookingStatus", "Completed"] },
                      "$guestCount",
                      0,
                    ],
                  },
                },
                grossBookedValue: {
                  $sum: {
                    $cond: [
                      {
                        $not: [{ $in: ["$bookingStatus", ["Rejected", "Cancelled"]] }],
                      },
                      "$totalAmount",
                      0,
                    ],
                  },
                },
              },
            },
          ],
          bookingStatusBreakdown: [
            {
              $group: {
                _id: "$bookingStatus",
                count: { $sum: 1 },
                totalAmount: { $sum: "$totalAmount" },
              },
            },
            {
              $project: {
                _id: 0,
                status: { $ifNull: ["$_id", "Unknown"] },
                count: 1,
                totalAmount: 1,
              },
            },
            { $sort: { count: -1 } },
          ],
          categoryBreakdown: [
            {
              $group: {
                _id: {
                  $ifNull: ["$packageSnapshot.categoryName", "Uncategorized"],
                },
                bookingsCount: { $sum: 1 },
                revenue: {
                  $sum: {
                    $cond: [{ $eq: ["$paymentStatus", "Paid"] }, "$totalAmount", 0],
                  },
                },
              },
            },
            {
              $project: {
                _id: 0,
                categoryName: "$_id",
                bookingsCount: 1,
                revenue: 1,
              },
            },
            { $sort: { bookingsCount: -1, revenue: -1 } },
          ],
          topPackages: [
            {
              $group: {
                _id: "$packageId",
                packageName: {
                  $first: { $ifNull: ["$packageSnapshot.name", "Unknown Package"] },
                },
                categoryName: {
                  $first: {
                    $ifNull: ["$packageSnapshot.categoryName", "Uncategorized"],
                  },
                },
                bookingsCount: { $sum: 1 },
                completedCount: {
                  $sum: { $cond: [{ $eq: ["$bookingStatus", "Completed"] }, 1, 0] },
                },
                paidRevenue: {
                  $sum: {
                    $cond: [{ $eq: ["$paymentStatus", "Paid"] }, "$totalAmount", 0],
                  },
                },
              },
            },
            { $sort: { bookingsCount: -1, paidRevenue: -1 } },
            { $limit: 5 },
            {
              $project: {
                _id: 0,
                packageId: "$_id",
                packageName: 1,
                categoryName: 1,
                bookingsCount: 1,
                completedCount: 1,
                paidRevenue: 1,
              },
            },
          ],
        },
      },
    ])
    .toArray();

  return (
    rows[0] ?? {
      bookingSummary: [],
      bookingStatusBreakdown: [],
      categoryBreakdown: [],
      topPackages: [],
    }
  );
};

const getPaymentFacet = async (
  filter: Document,
  windowStart: Date
): Promise<TPaymentFacetResult> => {
  const { paymentsCollection } = await getCollections();
  const rows = await paymentsCollection
    .aggregate<TPaymentFacetResult>([
      { $match: filter },
      {
        $facet: {
          revenueSummary: [
            {
              $group: {
                _id: null,
                totalTransactions: { $sum: 1 },
                paidTransactions: {
                  $sum: { $cond: [{ $eq: ["$status", "Paid"] }, 1, 0] },
                },
                pendingTransactions: {
                  $sum: { $cond: [{ $eq: ["$status", "Pending"] }, 1, 0] },
                },
                failedTransactions: {
                  $sum: { $cond: [{ $eq: ["$status", "Failed"] }, 1, 0] },
                },
                refundedTransactions: {
                  $sum: { $cond: [{ $eq: ["$status", "Refunded"] }, 1, 0] },
                },
                totalRevenue: {
                  $sum: {
                    $cond: [{ $eq: ["$status", "Paid"] }, "$amount", 0],
                  },
                },
              },
            },
          ],
          revenueByProvider: [
            { $match: { status: "Paid" } },
            {
              $group: {
                _id: { $ifNull: ["$provider", "unknown"] },
                totalAmount: { $sum: "$amount" },
                transactions: { $sum: 1 },
              },
            },
            {
              $project: {
                _id: 0,
                provider: "$_id",
                totalAmount: 1,
                transactions: 1,
              },
            },
            { $sort: { totalAmount: -1 } },
          ],
          monthlyRevenue: [
            {
              $match: {
                status: "Paid",
                paidAt: { $type: "date", $gte: windowStart },
              },
            },
            {
              $group: {
                _id: {
                  $dateToString: {
                    format: "%Y-%m",
                    date: "$paidAt",
                    timezone: "UTC",
                  },
                },
                revenue: { $sum: "$amount" },
                transactions: { $sum: 1 },
              },
            },
            { $sort: { _id: 1 } },
          ],
        },
      },
    ])
    .toArray();

  return (
    rows[0] ?? {
      revenueSummary: [],
      revenueByProvider: [],
      monthlyRevenue: [],
    }
  );
};

const getReviewSummary = async (filter: Document): Promise<TReviewSummary> => {
  const { reviewsCollection } = await getCollections();
  const rows = await reviewsCollection
    .aggregate<TReviewAggRow>([
      { $match: filter },
      {
        $group: {
          _id: null,
          totalReviews: { $sum: 1 },
          averageRating: { $avg: "$rating" },
        },
      },
    ])
    .toArray();

  const stats = rows[0];
  return {
    totalReviews: Number(stats?.totalReviews ?? 0),
    averageRating: stats ? Number(Number(stats.averageRating).toFixed(1)) : 0,
  };
};

const getAdminAnalytics = async (months: number) => {
  const { usersCollection, categoriesCollection } = await getCollections();
  const windowStart = getMonthsWindowStart(months);

  const [
    totalUsers,
    totalCategories,
    packageCounts,
    bookingFacet,
    paymentFacet,
    reviewSummary,
  ] = await Promise.all([
    usersCollection.countDocuments(),
    categoriesCollection.countDocuments(),
    getPackageCounts({}),
    getBookingFacet({}),
    getPaymentFacet({}, windowStart),
    getReviewSummary({}),
  ]);

  const bSummary = bookingFacet.bookingSummary[0];
  const pSummary = paymentFacet.revenueSummary[0];

  return {
    overview: {
      totalUsers,
      totalCategories,
      totalPackages: packageCounts.totalPackages,
      availablePackages: packageCounts.availablePackages,
      featuredPackages: packageCounts.featuredPackages,
      totalBookings: Number(bSummary?.totalBookings ?? 0),
      pendingBookings: Number(bSummary?.pendingBookings ?? 0),
      confirmedBookings: Number(bSummary?.confirmedBookings ?? 0),
      activeEventBookings: Number(bSummary?.activeEventBookings ?? 0),
      completedBookings: Number(bSummary?.completedBookings ?? 0),
      rejectedBookings: Number(bSummary?.rejectedBookings ?? 0),
      cancelledBookings: Number(bSummary?.cancelledBookings ?? 0),
      awaitingPaymentCount: Number(bSummary?.awaitingPaymentCount ?? 0),
      awaitingPaymentAmount: Number(bSummary?.awaitingPaymentAmount ?? 0),
      totalGuestsServed: Number(bSummary?.totalGuestsServed ?? 0),
      grossBookedValue: Number(bSummary?.grossBookedValue ?? 0),
      totalRevenue: Number(pSummary?.totalRevenue ?? 0),
      totalTransactions: Number(pSummary?.totalTransactions ?? 0),
      paidTransactions: Number(pSummary?.paidTransactions ?? 0),
      pendingTransactions: Number(pSummary?.pendingTransactions ?? 0),
      failedTransactions: Number(pSummary?.failedTransactions ?? 0),
      refundedTransactions: Number(pSummary?.refundedTransactions ?? 0),
      totalReviews: reviewSummary.totalReviews,
      averageRating: reviewSummary.averageRating,
    },
    bookingStatusBreakdown: bookingFacet.bookingStatusBreakdown,
    categoryBreakdown: bookingFacet.categoryBreakdown,
    revenueByProvider: paymentFacet.revenueByProvider,
    topPackages: bookingFacet.topPackages.map((item) => ({
      ...item,
      packageId: String(item.packageId),
    })),
    monthlyRevenue: buildMonthlySeries(months, paymentFacet.monthlyRevenue),
  };
};

const getManagerAnalytics = async (managerEmail: string, months: number) => {
  const { bookingsCollection } = await getCollections();
  const emailFilter = buildEmailFilter("managerEmail", managerEmail);
  const windowStart = getMonthsWindowStart(months);
  const startOfTodayUtc = getStartOfTodayUtc();

  const [
    packageCounts,
    bookingFacet,
    paymentFacet,
    reviewSummary,
    upcomingEvents,
  ] = await Promise.all([
    getPackageCounts(emailFilter),
    getBookingFacet(emailFilter),
    getPaymentFacet(emailFilter, windowStart),
    getReviewSummary(emailFilter),
    bookingsCollection
      .find(
        {
          ...emailFilter,
          bookingStatus: { $in: ["Confirmed", "Preparation", "In Progress"] },
          eventDate: { $gte: startOfTodayUtc },
        },
        {
          projection: {
            packageId: 1,
            "packageSnapshot.name": 1,
            "packageSnapshot.categoryName": 1,
            customerName: 1,
            customerEmail: 1,
            eventType: 1,
            eventDate: 1,
            location: 1,
            guestCount: 1,
            totalAmount: 1,
            bookingStatus: 1,
            paymentStatus: 1,
          },
        }
      )
      .sort({ eventDate: 1 })
      .limit(5)
      .toArray(),
  ]);

  const bSummary = bookingFacet.bookingSummary[0];
  const pSummary = paymentFacet.revenueSummary[0];

  return {
    managerEmail,
    overview: {
      totalPackages: packageCounts.totalPackages,
      availablePackages: packageCounts.availablePackages,
      featuredPackages: packageCounts.featuredPackages,
      totalBookings: Number(bSummary?.totalBookings ?? 0),
      pendingRequests: Number(bSummary?.pendingBookings ?? 0),
      activeEvents: Number(bSummary?.activeEventBookings ?? 0),
      completedEvents: Number(bSummary?.completedBookings ?? 0),
      rejectedBookings: Number(bSummary?.rejectedBookings ?? 0),
      cancelledBookings: Number(bSummary?.cancelledBookings ?? 0),
      awaitingPaymentCount: Number(bSummary?.awaitingPaymentCount ?? 0),
      awaitingPaymentAmount: Number(bSummary?.awaitingPaymentAmount ?? 0),
      totalGuestsServed: Number(bSummary?.totalGuestsServed ?? 0),
      totalRevenue: Number(pSummary?.totalRevenue ?? 0),
      paidTransactions: Number(pSummary?.paidTransactions ?? 0),
      totalReviews: reviewSummary.totalReviews,
      averageRating: reviewSummary.averageRating,
    },
    bookingStatusBreakdown: bookingFacet.bookingStatusBreakdown,
    topPackages: bookingFacet.topPackages.map((item) => ({
      ...item,
      packageId: String(item.packageId),
    })),
    monthlyRevenue: buildMonthlySeries(months, paymentFacet.monthlyRevenue),
    upcomingEvents,
  };
};

const getCustomerAnalytics = async (customerEmail: string) => {
  const { bookingsCollection, paymentsCollection, reviewsCollection } =
    await getCollections();
  const emailFilter = buildEmailFilter("customerEmail", customerEmail);
  const startOfTodayUtc = getStartOfTodayUtc();

  const [bookingFacet, spentRows, reviewsSubmitted, upcomingEvents] =
    await Promise.all([
      getBookingFacet(emailFilter),
      paymentsCollection
        .aggregate<{ totalSpent: number; paidCount: number }>([
          { $match: { ...emailFilter, status: "Paid" } },
          {
            $group: {
              _id: null,
              totalSpent: { $sum: "$amount" },
              paidCount: { $sum: 1 },
            },
          },
        ])
        .toArray(),
      reviewsCollection.countDocuments(emailFilter),
      bookingsCollection
        .find(
          {
            ...emailFilter,
            bookingStatus: {
              $in: ["Pending", "Confirmed", "Preparation", "In Progress"],
            },
            eventDate: { $gte: startOfTodayUtc },
          },
          {
            projection: {
              packageId: 1,
              "packageSnapshot.name": 1,
              "packageSnapshot.categoryName": 1,
              eventType: 1,
              eventDate: 1,
              location: 1,
              guestCount: 1,
              totalAmount: 1,
              bookingStatus: 1,
              paymentStatus: 1,
            },
          }
        )
        .sort({ eventDate: 1 })
        .limit(5)
        .toArray(),
    ]);

  const bSummary = bookingFacet.bookingSummary[0];
  const spent = spentRows[0];

  return {
    customerEmail,
    overview: {
      totalBookings: Number(bSummary?.totalBookings ?? 0),
      pendingBookings: Number(bSummary?.pendingBookings ?? 0),
      activeEvents: Number(bSummary?.activeEventBookings ?? 0),
      completedBookings: Number(bSummary?.completedBookings ?? 0),
      rejectedBookings: Number(bSummary?.rejectedBookings ?? 0),
      cancelledBookings: Number(bSummary?.cancelledBookings ?? 0),
      awaitingPaymentCount: Number(bSummary?.awaitingPaymentCount ?? 0),
      awaitingPaymentAmount: Number(bSummary?.awaitingPaymentAmount ?? 0),
      totalSpent: Number(spent?.totalSpent ?? 0),
      paidPayments: Number(spent?.paidCount ?? 0),
      reviewsSubmitted,
    },
    bookingStatusBreakdown: bookingFacet.bookingStatusBreakdown,
    upcomingEvents,
  };
};

export const AnalyticsService = {
  getAdminAnalytics,
  getManagerAnalytics,
  getCustomerAnalytics,
};