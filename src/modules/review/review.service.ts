import { ObjectId, type Document, type WithId } from "mongodb";
import { getCollections } from "../../config/db.js";
import type { TReviewCreatePayload, TReviewQuery } from "./review.interface.js";

const escapeRegex = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getAllReviews = async (query: TReviewQuery) => {
  const { reviewsCollection } = await getCollections();
  const filter: Document = {};

  if (query.packageId) {
    filter.packageId = new ObjectId(query.packageId);
  }

  if (query.managerEmail) {
    filter.managerEmail = {
      $regex: `^${escapeRegex(query.managerEmail)}$`,
      $options: "i",
    };
  }

  if (query.customerEmail) {
    filter.customerEmail = {
      $regex: `^${escapeRegex(query.customerEmail)}$`,
      $options: "i",
    };
  }

  if (query.minRating !== undefined) {
    filter.rating = { $gte: query.minRating };
  }

  const sortStage: Record<string, 1 | -1> =
    query.sort === "highest"
      ? { rating: -1, createdAt: -1 }
      : { createdAt: -1 };

  const skip = (query.page - 1) * query.limit;

  // Hide customerEmail from public review listings to protect user privacy
  const findOptions = query.includeCustomerEmail
    ? {}
    : { projection: { customerEmail: 0 } };

  const [reviews, total, statsResult] = await Promise.all([
    reviewsCollection
      .find(filter, findOptions)
      .sort(sortStage)
      .skip(skip)
      .limit(query.limit)
      .toArray(),
    reviewsCollection.countDocuments(filter),
    reviewsCollection
      .aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            averageRating: { $avg: "$rating" },
            totalReviews: { $sum: 1 },
          },
        },
      ])
      .toArray(),
  ]);

  const stats = statsResult[0];
  const averageRating = stats
    ? Number(Number(stats.averageRating).toFixed(1))
    : 0;

  return {
    reviews,
    summary: {
      averageRating,
      totalReviews: total,
    },
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };
};

const getReviewById = async (id: string): Promise<WithId<Document> | null> => {
  const { reviewsCollection } = await getCollections();
  return reviewsCollection.findOne({ _id: new ObjectId(id) });
};

const getReviewByBookingId = async (
  bookingId: string
): Promise<WithId<Document> | null> => {
  const { reviewsCollection } = await getCollections();
  return reviewsCollection.findOne({ bookingId: new ObjectId(bookingId) });
};

const createReview = async (payload: TReviewCreatePayload) => {
  const { reviewsCollection } = await getCollections();
  const now = new Date();
  const newReview = {
    ...payload,
    createdAt: now,
    updatedAt: now,
  };

  const result = await reviewsCollection.insertOne(newReview);
  return { _id: result.insertedId, ...newReview };
};

const deleteReview = async (id: string) => {
  const { reviewsCollection } = await getCollections();
  return reviewsCollection.deleteOne({ _id: new ObjectId(id) });
};

export const ReviewService = {
  getAllReviews,
  getReviewById,
  getReviewByBookingId,
  createReview,
  deleteReview,
};