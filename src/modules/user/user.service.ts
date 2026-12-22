import { ObjectId, type Document, type WithId } from "mongodb";
import { getCollections } from "../../config/db.js";
import type { TUserRole } from "../../middlewares/auth.js";
import type { TUpdateProfilePayload, TUserQuery } from "./user.interface.js";

const escapeRegex = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const SAFE_USER_PROJECTION: Document = {
  name: 1,
  email: 1,
  role: 1,
  image: 1,
  emailVerified: 1,
  createdAt: 1,
  updatedAt: 1,
};

type TRoleSummaryRow = {
  _id: string | null;
  count: number;
};

const getAllUsers = async (query: TUserQuery) => {
  const { usersCollection } = await getCollections();
  const filter: Document = {};

  if (query.role) {
    filter.role = query.role;
  }

  if (query.search) {
    const regex = { $regex: escapeRegex(query.search), $options: "i" };
    filter.$or = [{ name: regex }, { email: regex }];
  }

  const skip = (query.page - 1) * query.limit;

  const [users, total, roleRows] = await Promise.all([
    usersCollection
      .find(filter, { projection: SAFE_USER_PROJECTION })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .toArray(),
    usersCollection.countDocuments(filter),
    usersCollection
      .aggregate<TRoleSummaryRow>([
        {
          $group: {
            _id: "$role",
            count: { $sum: 1 },
          },
        },
      ])
      .toArray(),
  ]);

  const roleCounts = {
    admin: 0,
    manager: 0,
    customer: 0,
  };

  for (const row of roleRows) {
    if (row._id === "admin") roleCounts.admin += row.count;
    else if (row._id === "manager") roleCounts.manager += row.count;
    else roleCounts.customer += row.count;
  }

  return {
    users,
    summary: {
      totalUsers: roleCounts.admin + roleCounts.manager + roleCounts.customer,
      admins: roleCounts.admin,
      managers: roleCounts.manager,
      customers: roleCounts.customer,
    },
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };
};

const getUserById = async (id: string): Promise<WithId<Document> | null> => {
  const { usersCollection } = await getCollections();
  return usersCollection.findOne(
    { _id: new ObjectId(id) },
    { projection: SAFE_USER_PROJECTION }
  );
};

const updateUserRole = async (
  id: string,
  role: TUserRole
): Promise<WithId<Document> | null> => {
  const { usersCollection } = await getCollections();
  return usersCollection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    {
      $set: {
        role,
        updatedAt: new Date(),
      },
    },
    {
      returnDocument: "after",
      projection: SAFE_USER_PROJECTION,
    }
  );
};

const updateOwnProfile = async (
  id: string,
  payload: TUpdateProfilePayload
): Promise<WithId<Document> | null> => {
  const { usersCollection } = await getCollections();
  const updateFields: Document = { updatedAt: new Date() };

  if (payload.name !== undefined) {
    updateFields.name = payload.name;
  }
  if (payload.image !== undefined) {
    updateFields.image = payload.image;
  }

  return usersCollection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: updateFields },
    {
      returnDocument: "after",
      projection: SAFE_USER_PROJECTION,
    }
  );
};

export const UserService = {
  getAllUsers,
  getUserById,
  updateUserRole,
  updateOwnProfile,
};