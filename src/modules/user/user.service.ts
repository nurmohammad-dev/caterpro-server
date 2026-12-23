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
  isActive: 1,
  contactNumber: 1,
  address: 1,
  businessName: 1,
  description: 1,
  businessImage: 1,
  createdAt: 1,
  updatedAt: 1,
};

type TRoleSummaryRow = {
  _id: string | null;
  count: number;
  activeCount: number;
  inactiveCount: number;
};

const getAllUsers = async (query: TUserQuery) => {
  const { usersCollection } = await getCollections();
  const filter: Document = {};

  if (query.role) {
    filter.role = query.role;
  }

  if (query.isActive === true) {
    filter.isActive = { $ne: false };
  } else if (query.isActive === false) {
    filter.isActive = false;
  }

  if (query.search) {
    const regex = { $regex: escapeRegex(query.search), $options: "i" };
    filter.$or = [{ name: regex }, { email: regex }, { businessName: regex }];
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
            activeCount: {
              $sum: { $cond: [{ $ne: ["$isActive", false] }, 1, 0] },
            },
            inactiveCount: {
              $sum: { $cond: [{ $eq: ["$isActive", false] }, 1, 0] },
            },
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
  let activeUsers = 0;
  let inactiveUsers = 0;

  for (const row of roleRows) {
    if (row._id === "admin") roleCounts.admin += row.count;
    else if (row._id === "manager") roleCounts.manager += row.count;
    else roleCounts.customer += row.count;

    activeUsers += row.activeCount;
    inactiveUsers += row.inactiveCount;
  }

  return {
    users: users.map((u) => ({ ...u, isActive: u.isActive !== false })),
    summary: {
      totalUsers: roleCounts.admin + roleCounts.manager + roleCounts.customer,
      admins: roleCounts.admin,
      managers: roleCounts.manager,
      customers: roleCounts.customer,
      activeUsers,
      inactiveUsers,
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
  const user = await usersCollection.findOne(
    { _id: new ObjectId(id) },
    { projection: SAFE_USER_PROJECTION }
  );
  return user ? { ...user, isActive: user.isActive !== false } : null;
};

const updateUserRole = async (
  id: string,
  role: TUserRole
): Promise<WithId<Document> | null> => {
  const { usersCollection } = await getCollections();
  const updated = await usersCollection.findOneAndUpdate(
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
  return updated ? { ...updated, isActive: updated.isActive !== false } : null;
};

const updateUserStatus = async (
  id: string,
  isActive: boolean
): Promise<WithId<Document> | null> => {
  const { usersCollection } = await getCollections();
  const updated = await usersCollection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    {
      $set: {
        isActive,
        updatedAt: new Date(),
      },
    },
    {
      returnDocument: "after",
      projection: SAFE_USER_PROJECTION,
    }
  );
  return updated ? { ...updated, isActive: updated.isActive !== false } : null;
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
  if (payload.contactNumber !== undefined) {
    updateFields.contactNumber = payload.contactNumber;
  }
  if (payload.address !== undefined) {
    updateFields.address = payload.address;
  }
  if (payload.businessName !== undefined) {
    updateFields.businessName = payload.businessName;
  }
  if (payload.description !== undefined) {
    updateFields.description = payload.description;
  }
  if (payload.businessImage !== undefined) {
    updateFields.businessImage = payload.businessImage;
  }

  const updated = await usersCollection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: updateFields },
    {
      returnDocument: "after",
      projection: SAFE_USER_PROJECTION,
    }
  );
  return updated ? { ...updated, isActive: updated.isActive !== false } : null;
};

export const UserService = {
  getAllUsers,
  getUserById,
  updateUserRole,
  updateUserStatus,
  updateOwnProfile,
};