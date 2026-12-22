import {
  MongoServerError,
  ObjectId,
  type Document,
  type WithId,
} from "mongodb";
import Stripe from "stripe";
import { getCollections } from "../../config/db.js";
import { env } from "../../config/env.js";
import type {
  TPayment,
  TPaymentCreatePayload,
  TPaymentQuery,
} from "./payment.interface.js";

const escapeRegex = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

let stripeClient: Stripe | null = null;

const getStripeClient = (): Stripe => {
  if (!env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is not configured in server .env");
  }

  if (!stripeClient) {
    // Default initialization uses the API version pinned by the installed stripe SDK
    stripeClient = new Stripe(env.STRIPE_SECRET_KEY);
  }

  return stripeClient;
};

const getPaymentIntentId = (
  paymentIntent: Stripe.Checkout.Session["payment_intent"]
): string => {
  if (typeof paymentIntent === "string") return paymentIntent;
  if (
    paymentIntent &&
    typeof paymentIntent === "object" &&
    "id" in paymentIntent
  ) {
    return paymentIntent.id;
  }
  return "";
};

type TCreateCheckoutParams = {
  paymentId: string;
  bookingId: string;
  transactionId: string;
  packageName: string;
  customerEmail: string;
  managerEmail: string;
  amount: number;
  currency: string;
};

type TFinalizeResult =
  | { ok: true; alreadyPaid: boolean; payment: WithId<Document> }
  | { ok: false; status: number; message: string };

const getAllPayments = async (query: TPaymentQuery) => {
  const { paymentsCollection } = await getCollections();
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

  if (query.bookingId) {
    filter.bookingId = new ObjectId(query.bookingId);
  }

  if (query.status) {
    filter.status = query.status;
  }

  if (query.provider) {
    filter.provider = query.provider;
  }

  if (query.search) {
    const regex = { $regex: escapeRegex(query.search), $options: "i" };
    filter.$or = [
      { transactionId: regex },
      { customerName: regex },
      { customerEmail: regex },
      { packageName: regex },
    ];
  }

  const skip = (query.page - 1) * query.limit;

  const [payments, total, summaryResult] = await Promise.all([
    paymentsCollection
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .toArray(),
    paymentsCollection.countDocuments(filter),
    paymentsCollection
      .aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            totalTransactions: { $sum: 1 },
            paidTransactions: {
              $sum: { $cond: [{ $eq: ["$status", "Paid"] }, 1, 0] },
            },
            totalPaidAmount: {
              $sum: { $cond: [{ $eq: ["$status", "Paid"] }, "$amount", 0] },
            },
          },
        },
      ])
      .toArray(),
  ]);

  const stats = summaryResult[0];

  return {
    payments,
    summary: {
      totalTransactions: Number(stats?.totalTransactions ?? 0),
      paidTransactions: Number(stats?.paidTransactions ?? 0),
      totalPaidAmount: Number(stats?.totalPaidAmount ?? 0),
    },
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };
};

const getPaymentById = async (id: string): Promise<WithId<Document> | null> => {
  const { paymentsCollection } = await getCollections();
  return paymentsCollection.findOne({ _id: new ObjectId(id) });
};

const getPaymentsByBookingId = async (
  bookingId: string
): Promise<WithId<Document>[]> => {
  const { paymentsCollection } = await getCollections();
  return paymentsCollection
    .find({ bookingId: new ObjectId(bookingId) })
    .sort({ createdAt: -1 })
    .toArray();
};

const getPaidPaymentByBookingId = async (
  bookingId: string
): Promise<WithId<Document> | null> => {
  const { paymentsCollection } = await getCollections();
  return paymentsCollection.findOne({
    bookingId: new ObjectId(bookingId),
    status: "Paid",
  });
};

const createPendingPayment = async (payload: TPaymentCreatePayload) => {
  const { paymentsCollection } = await getCollections();
  const now = new Date();
  const newPayment: TPayment = {
    ...payload,
    status: "Pending",
    stripePaymentIntentId: "",
    paidAt: null,
    createdAt: now,
    updatedAt: now,
  };

  const result = await paymentsCollection.insertOne(newPayment);
  return { _id: result.insertedId, ...newPayment };
};

const attachStripeSession = async (
  paymentId: ObjectId,
  bookingId: ObjectId,
  stripeSessionId: string
) => {
  const { paymentsCollection, bookingsCollection } = await getCollections();
  const now = new Date();

  await Promise.all([
    paymentsCollection.updateOne(
      { _id: paymentId },
      { $set: { stripeSessionId, updatedAt: now } }
    ),
    bookingsCollection.updateOne(
      { _id: bookingId, paymentStatus: { $in: ["Unpaid", "Failed"] } },
      { $set: { paymentStatus: "Pending", updatedAt: now } }
    ),
  ]);
};

const markPaymentFailed = async (paymentId: ObjectId) => {
  const { paymentsCollection } = await getCollections();
  await paymentsCollection.updateOne(
    { _id: paymentId, status: "Pending" },
    { $set: { status: "Failed", updatedAt: new Date() } }
  );
};

const markSessionFailed = async (
  stripeSessionId: string,
  nextBookingStatus: "Unpaid" | "Failed"
) => {
  const { paymentsCollection, bookingsCollection } = await getCollections();
  const now = new Date();

  const updated = await paymentsCollection.findOneAndUpdate(
    { stripeSessionId, status: "Pending" },
    { $set: { status: "Failed", updatedAt: now } },
    { returnDocument: "after" }
  );

  if (updated) {
    await bookingsCollection.updateOne(
      { _id: updated.bookingId, paymentStatus: "Pending" },
      { $set: { paymentStatus: nextBookingStatus, updatedAt: now } }
    );
  }
};

const createStripeCheckoutSession = async (
  params: TCreateCheckoutParams
): Promise<Stripe.Checkout.Session> => {
  const stripe = getStripeClient();
  const unitAmount = Math.round(params.amount * 100);

  // Omit payment_method_types so Stripe uses dynamic methods compatible with newer API versions
  return stripe.checkout.sessions.create(
    {
      mode: "payment",
      customer_email: params.customerEmail,
      line_items: [
        {
          price_data: {
            currency: params.currency,
            unit_amount: unitAmount,
            product_data: {
              name: params.packageName || "CaterPro Catering Booking",
              description: `Booking payment (${params.transactionId})`,
            },
          },
          quantity: 1,
        },
      ],
      metadata: {
        paymentId: params.paymentId,
        bookingId: params.bookingId,
        transactionId: params.transactionId,
        customerEmail: params.customerEmail,
        managerEmail: params.managerEmail,
        provider: "stripe",
      },
      success_url: `${env.CLIENT_URL}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.CLIENT_URL}/payment/cancel?bookingId=${params.bookingId}`,
    },
    {
      idempotencyKey: params.transactionId,
    }
  );
};

const retrieveStripeSession = async (
  sessionId: string
): Promise<Stripe.Checkout.Session> => {
  const stripe = getStripeClient();
  return stripe.checkout.sessions.retrieve(sessionId);
};

const constructWebhookEvent = (
  rawBody: Buffer,
  signature: string
): Stripe.Event => {
  const stripe = getStripeClient();
  if (!env.STRIPE_WEBHOOK_SECRET) {
    throw new Error("STRIPE_WEBHOOK_SECRET is not configured in server .env");
  }
  return stripe.webhooks.constructEvent(
    rawBody,
    signature,
    env.STRIPE_WEBHOOK_SECRET
  );
};

const syncBookingAsPaid = async (
  bookingId: ObjectId,
  transactionId: string,
  paidAt: Date
) => {
  const { bookingsCollection } = await getCollections();
  await bookingsCollection.updateOne(
    { _id: bookingId, paymentStatus: { $ne: "Paid" } },
    {
      $set: {
        paymentStatus: "Paid",
        transactionId,
        paidAt,
        updatedAt: paidAt,
      },
    }
  );
};

const finalizePaidSession = async (
  session: Stripe.Checkout.Session
): Promise<TFinalizeResult> => {
  if (session.payment_status !== "paid") {
    return {
      ok: false,
      status: 400,
      message: `Checkout session payment status is "${session.payment_status}", not paid`,
    };
  }

  const { paymentsCollection } = await getCollections();

  // Locate payment document by Stripe session ID, falling back to metadata paymentId
  let payment = await paymentsCollection.findOne({
    stripeSessionId: session.id,
  });

  const metadataPaymentId = session.metadata?.paymentId;
  if (!payment && metadataPaymentId && ObjectId.isValid(metadataPaymentId)) {
    payment = await paymentsCollection.findOne({
      _id: new ObjectId(metadataPaymentId),
    });
  }

  if (!payment) {
    return {
      ok: false,
      status: 404,
      message: "Payment record not found for this Stripe session",
    };
  }

  if (payment.status === "Paid") {
    const paidAt =
      payment.paidAt instanceof Date ? payment.paidAt : new Date();
    await syncBookingAsPaid(
      payment.bookingId as ObjectId,
      String(payment.transactionId),
      paidAt
    );
    return { ok: true, alreadyPaid: true, payment };
  }

  // Strictly verify Stripe amount and currency against stored database payment record
  const expectedMinorAmount = Math.round(Number(payment.amount) * 100);
  const actualCurrency = (session.currency ?? "").toLowerCase();
  const expectedCurrency = String(payment.currency ?? "").toLowerCase();

  if (
    session.amount_total !== expectedMinorAmount ||
    actualCurrency !== expectedCurrency
  ) {
    return {
      ok: false,
      status: 400,
      message: "Payment verification failed: amount or currency mismatch",
    };
  }

  const now = new Date();
  let updated: WithId<Document> | null = null;

  try {
    updated = await paymentsCollection.findOneAndUpdate(
      { _id: payment._id, status: { $ne: "Paid" } },
      {
        $set: {
          status: "Paid",
          stripeSessionId: session.id,
          stripePaymentIntentId: getPaymentIntentId(session.payment_intent),
          paidAt: now,
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      return {
        ok: false,
        status: 409,
        message: "A completed payment already exists for this booking",
      };
    }
    throw error;
  }

  if (!updated) {
    const latest = await paymentsCollection.findOne({ _id: payment._id });
    if (latest && latest.status === "Paid") {
      const paidAt = latest.paidAt instanceof Date ? latest.paidAt : now;
      await syncBookingAsPaid(
        latest.bookingId as ObjectId,
        String(latest.transactionId),
        paidAt
      );
      return { ok: true, alreadyPaid: true, payment: latest };
    }
    return {
      ok: false,
      status: 409,
      message: "Payment state changed concurrently. Please retry verification.",
    };
  }

  await syncBookingAsPaid(
    updated.bookingId as ObjectId,
    String(updated.transactionId),
    now
  );

  return { ok: true, alreadyPaid: false, payment: updated };
};

export const PaymentService = {
  getAllPayments,
  getPaymentById,
  getPaymentsByBookingId,
  getPaidPaymentByBookingId,
  createPendingPayment,
  attachStripeSession,
  markPaymentFailed,
  markSessionFailed,
  createStripeCheckoutSession,
  retrieveStripeSession,
  constructWebhookEvent,
  finalizePaidSession,
};