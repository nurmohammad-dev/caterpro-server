import {
  MongoClient,
  ServerApiVersion,
  type Collection,
  type Db,
  type Document,
} from "mongodb";
import { env } from "./env.js";

const client = new MongoClient(env.MONGODB_URI, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
  serverSelectionTimeoutMS: 10000,
});

let db: Db | null = null;

export interface AppCollections {
  db: Db;
  usersCollection: Collection<Document>;
  categoriesCollection: Collection<Document>;
  packagesCollection: Collection<Document>;
  bookingsCollection: Collection<Document>;
  paymentsCollection: Collection<Document>;
  reviewsCollection: Collection<Document>;
}

export async function connectDB(): Promise<Db> {
  if (!db) {
    await client.connect();
    db = client.db(env.DB_NAME);

    await db
      .collection("payments")
      .createIndex(
        { bookingId: 1 },
        { unique: true, partialFilterExpression: { status: "Paid" } }
      );

    console.log(`Connected to MongoDB Atlas (DB: ${env.DB_NAME})!`);
  }
  return db;
}

export async function closeDB(): Promise<void> {
  if (db) {
    await client.close();
    db = null;
    console.log("MongoDB connection closed.");
  }
}

export async function getCollections(): Promise<AppCollections> {
  const database = await connectDB();
  return {
    db: database,
    usersCollection: database.collection("users"),
    categoriesCollection: database.collection("categories"),
    packagesCollection: database.collection("packages"),
    bookingsCollection: database.collection("bookings"),
    paymentsCollection: database.collection("payments"),
    reviewsCollection: database.collection("reviews"),
  };
}