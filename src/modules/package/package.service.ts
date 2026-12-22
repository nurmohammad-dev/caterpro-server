import { ObjectId, type Document, type WithId } from "mongodb";
import { getCollections } from "../../config/db.js";
import { isValidObjectId } from "../category/category.service.js";
import type {
  TPackage,
  TPackageCreatePayload,
  TPackageQuery,
} from "./package.interface.js";

const escapeRegex = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getAllPackages = async (query: TPackageQuery) => {
  const { packagesCollection } = await getCollections();
  const filter: Document = {};

  // Show only available packages publicly unless admin/manager requests all
  if (!query.includeUnavailable) {
    filter.isAvailable = true;
  }

  // Scope packages to a specific manager email (case-insensitive)
  if (query.managerEmail) {
    filter.managerEmail = {
      $regex: `^${escapeRegex(query.managerEmail)}$`,
      $options: "i",
    };
  }

  // Case-insensitive partial search by package name
  if (query.search) {
    filter.name = { $regex: escapeRegex(query.search), $options: "i" };
  }

  // Filter by category ID (ObjectId) or category name (case-insensitive)
  if (query.category) {
    if (isValidObjectId(query.category)) {
      filter.categoryId = new ObjectId(query.category);
    } else {
      filter.categoryName = {
        $regex: `^${escapeRegex(query.category)}$`,
        $options: "i",
      };
    }
  }

  // Filter by per-person price range
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    const priceFilter: Document = {};
    if (query.minPrice !== undefined) priceFilter.$gte = query.minPrice;
    if (query.maxPrice !== undefined) priceFilter.$lte = query.maxPrice;
    filter.pricePerPerson = priceFilter;
  }

  // Filter featured packages for the homepage section
  if (query.featured === true) {
    filter.isFeatured = true;
  }

  // Map sort option to MongoDB sort specification
  let sortStage: Record<string, 1 | -1> = { createdAt: -1 };
  if (query.sort === "price_asc") {
    sortStage = { pricePerPerson: 1, createdAt: -1 };
  } else if (query.sort === "price_desc") {
    sortStage = { pricePerPerson: -1, createdAt: -1 };
  }

  const skip = (query.page - 1) * query.limit;

  // Fetch paginated results and total count in parallel
  const [packages, total] = await Promise.all([
    packagesCollection
      .find(filter)
      .sort(sortStage)
      .skip(skip)
      .limit(query.limit)
      .toArray(),
    packagesCollection.countDocuments(filter),
  ]);

  return {
    packages,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };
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