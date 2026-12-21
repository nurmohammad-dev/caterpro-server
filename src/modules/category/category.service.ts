import { ObjectId, type Document, type WithId } from "mongodb";
import { getCollections } from "../../config/db.js";
import type { TCategory, TCategoryPayload } from "./category.interface.js";

const escapeRegex = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const isValidObjectId = (id: string): boolean =>
  ObjectId.isValid(id) && /^[0-9a-fA-F]{24}$/.test(id);

const getAllCategories = async (): Promise<WithId<Document>[]> => {
  const { categoriesCollection } = await getCollections();
  return categoriesCollection.find().sort({ createdAt: -1 }).toArray();
};

const getCategoryById = async (
  id: string
): Promise<WithId<Document> | null> => {
  const { categoriesCollection } = await getCollections();
  return categoriesCollection.findOne({ _id: new ObjectId(id) });
};

const findCategoryByName = async (
  name: string,
  excludeId?: string
): Promise<WithId<Document> | null> => {
  const { categoriesCollection } = await getCollections();
  const filter: Document = {
    name: { $regex: `^${escapeRegex(name)}$`, $options: "i" },
  };

  if (excludeId) {
    filter._id = { $ne: new ObjectId(excludeId) };
  }

  return categoriesCollection.findOne(filter);
};

const createCategory = async (payload: TCategoryPayload) => {
  const { categoriesCollection } = await getCollections();
  const now = new Date();
  const newCategory: TCategory = {
    name: payload.name,
    description: payload.description,
    image: payload.image ?? "",
    createdAt: now,
    updatedAt: now,
  };

  const result = await categoriesCollection.insertOne(newCategory);
  return { _id: result.insertedId, ...newCategory };
};

const updateCategory = async (
  id: string,
  payload: Partial<TCategory>
): Promise<WithId<Document> | null> => {
  const { categoriesCollection } = await getCollections();
  return categoriesCollection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: payload },
    { returnDocument: "after" }
  );
};

const deleteCategory = async (id: string) => {
  const { categoriesCollection } = await getCollections();
  return categoriesCollection.deleteOne({ _id: new ObjectId(id) });
};

export const CategoryService = {
  getAllCategories,
  getCategoryById,
  findCategoryByName,
  createCategory,
  updateCategory,
  deleteCategory,
};