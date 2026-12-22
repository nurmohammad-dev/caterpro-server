import { ObjectId, type Document, type WithId, type PushOperator } from "mongodb";
import { getCollections } from "../../config/db.js";
import type {
  TBooking,
  TBookingCreatePayload,
  TBookingQuery,
  TBookingStatus,
} from "./booking.interface.js";

const escapeRegex = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getAllBookings = async (query: TBookingQuery) => {
  const { bookingsCollection } = await getCollections();
  const filter: Document = {};

  if (query.customerEmail) {
    filter.customerEmail = {
      $regex: `^${escapeRegex(query.customerEmail)}$`,
      $options: "i",
    };
  }

  if (query.managerEmail) {
    filter.managerEmail = {
      $regex: `^${escapeRegex(query.managerEmail)}$`,
      $options: "i",
    };
  }

  if (query.bookingStatus) {
    filter.bookingStatus = query.bookingStatus;
  }

  if (query.paymentStatus) {
    filter.paymentStatus = query.paymentStatus;
  }

  // Completed events that have not been paid yet
  if (query.awaitingPayment) {
    filter.bookingStatus = "Completed";
    filter.paymentStatus = { $ne: "Paid" };
  }

  // Search by customer name, email, or booked package name
  if (query.search) {
    const regex = { $regex: escapeRegex(query.search), $options: "i" };
    filter.$or = [
      { customerName: regex },
      { customerEmail: regex },
      { "packageSnapshot.name": regex },
    ];
  }

  // Filter bookings falling on a specific UTC calendar date (YYYY-MM-DD)
  if (query.eventDate) {
    const startOfDay = new Date(`${query.eventDate}T00:00:00.000Z`);
    const endOfDay = new Date(`${query.eventDate}T23:59:59.999Z`);
    filter.eventDate = { $gte: startOfDay, $lte: endOfDay };
  }

  const skip = (query.page - 1) * query.limit;

  const [bookings, total] = await Promise.all([
    bookingsCollection
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .toArray(),
    bookingsCollection.countDocuments(filter),
  ]);

  return {
    bookings,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };
};

const getBookingById = async (
  id: string
): Promise<WithId<Document> | null> => {
  const { bookingsCollection } = await getCollections();
  return bookingsCollection.findOne({ _id: new ObjectId(id) });
};

const createBooking = async (payload: TBookingCreatePayload) => {
  const { bookingsCollection } = await getCollections();
  const now = new Date();

  const newBooking: TBooking = {
    ...payload,
    bookingStatus: "Pending",
    paymentStatus: "Unpaid",
    statusHistory: [{ status: "Pending", updatedAt: now }],
    createdAt: now,
    updatedAt: now,
  };

  const result = await bookingsCollection.insertOne(newBooking);
  return { _id: result.insertedId, ...newBooking };
};

const updateBookingStatus = async (
  id: string,
  expectedCurrentStatus: TBookingStatus,
  nextStatus: TBookingStatus
): Promise<WithId<Document> | null> => {
  const { bookingsCollection } = await getCollections();
  const now = new Date();

  // Match expectedCurrentStatus atomically to prevent conflicting concurrent updates
  return bookingsCollection.findOneAndUpdate(
    { _id: new ObjectId(id), bookingStatus: expectedCurrentStatus },
    {
      $set: {
        bookingStatus: nextStatus,
        updatedAt: now,
      },
      $push: {
        statusHistory: {
          status: nextStatus,
          updatedAt: now,
        },
      } as unknown as PushOperator<Document>,
    },
    { returnDocument: "after" }
  );
};

export const BookingService = {
  getAllBookings,
  getBookingById,
  createBooking,
  updateBookingStatus,
};