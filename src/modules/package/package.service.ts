import { ObjectId, type Document, type WithId } from "mongodb";
import { getCollections } from "../../config/db.js";
import type { TPackage, TPackageCreatePayload } from "./package.interface.js";

const getAllPackages = async (): Promise<WithId<Document>[]> => {
  const { packagesCollection } = await getCollections();
  return packagesCollection.find().sort({ createdAt: -1 }).toArray();
};

const getPackageById = async (
  id: string
): Promise<WithId<Document> | null> => {
  const { packagesCollection } = await getCollections();
  return packagesCollection.findOne({ _id: new ObjectId(id) });
};

const createPackage = async (payload: TPackageCreatePayload) => {
  const { packagesCollection } = await getCollections();
  const now = new Date();
  const newPackage: TPackage = {
    ...payload,
    createdAt: now,
    updatedAt: now,
  };

  const result = await packagesCollection.insertOne(newPackage);
  return { _id: result.insertedId, ...newPackage };
};

const updatePackage = async (
  id: string,
  payload: Partial<TPackage>
): Promise<WithId<Document> | null> => {
  const { packagesCollection } = await getCollections();
  return packagesCollection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: payload },
    { returnDocument: "after" }
  );
};

const hasBookingsForPackage = async (id: string): Promise<boolean> => {
  const { bookingsCollection } = await getCollections();
  const booking = await bookingsCollection.findOne(
    { packageId: new ObjectId(id) },
    { projection: { _id: 1 } }
  );
  return Boolean(booking);
};

const deletePackage = async (id: string) => {
  const { packagesCollection } = await getCollections();
  return packagesCollection.deleteOne({ _id: new ObjectId(id) });
};

export const PackageService = {
  getAllPackages,
  getPackageById,
  createPackage,
  updatePackage,
  hasBookingsForPackage,
  deletePackage,
};