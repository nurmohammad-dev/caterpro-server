import type { Request, Response } from "express";
import type { TUserRole } from "../../middlewares/auth.js";
import { isValidObjectId } from "../category/category.service.js";
import type { TUpdateProfilePayload, TUserQuery } from "./user.interface.js";
import { UserService } from "./user.service.js";

const VALID_ROLES: TUserRole[] = ["customer", "manager", "admin"];

const getQueryString = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const isValidImageUrl = (value: string): boolean => {
  if (value === "") return true;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

const getMe = async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      message: "Authentication required",
    });
    return;
  }

  const user = isValidObjectId(req.user.id)
    ? await UserService.getUserById(req.user.id)
    : null;

  if (!user) {
    res.status(404).json({
      success: false,
      message: "User not found",
    });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Profile retrieved successfully",
    data: {
      ...user,
      id: String(user._id),
    },
  });
};

const updateMe = async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      message: "Authentication required",
    });
    return;
  }

  const body = req.body ?? {};

  // Prevent users from tampering with their own role, email, or active status
  if (
    body.role !== undefined ||
    body.email !== undefined ||
    body.isActive !== undefined
  ) {
    res.status(400).json({
      success: false,
      message: "Role, email, and status cannot be updated from this endpoint",
    });
    return;
  }

  const hasBusinessFields =
    body.businessName !== undefined ||
    body.description !== undefined ||
    body.businessImage !== undefined;

  if (hasBusinessFields && req.user.role !== "manager") {
    res.status(403).json({
      success: false,
      message: "Business profile fields can only be updated by catering managers",
    });
    return;
  }

  const payload: TUpdateProfilePayload = {};

  if (body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      res.status(400).json({
        success: false,
        message: "Name cannot be empty",
      });
      return;
    }
    payload.name = name;
  }

  if (body.image !== undefined) {
    if (typeof body.image !== "string") {
      res.status(400).json({
        success: false,
        message: "image must be a string URL",
      });
      return;
    }
    const image = body.image.trim();
    if (!isValidImageUrl(image)) {
      res.status(400).json({
        success: false,
        message: "image must be a valid http(s) URL or relative path",
      });
      return;
    }
    payload.image = image;
  }

  if (body.contactNumber !== undefined) {
    if (typeof body.contactNumber !== "string") {
      res.status(400).json({
        success: false,
        message: "contactNumber must be a string",
      });
      return;
    }
    const contactNumber = body.contactNumber.trim();
    if (contactNumber.length > 30) {
      res.status(400).json({
        success: false,
        message: "contactNumber cannot exceed 30 characters",
      });
      return;
    }
    payload.contactNumber = contactNumber;
  }

  if (body.address !== undefined) {
    if (typeof body.address !== "string") {
      res.status(400).json({
        success: false,
        message: "address must be a string",
      });
      return;
    }
    const address = body.address.trim();
    if (address.length > 300) {
      res.status(400).json({
        success: false,
        message: "address cannot exceed 300 characters",
      });
      return;
    }
    payload.address = address;
  }

  if (body.businessName !== undefined) {
    if (typeof body.businessName !== "string") {
      res.status(400).json({
        success: false,
        message: "businessName must be a string",
      });
      return;
    }
    const businessName = body.businessName.trim();
    if (businessName.length > 120) {
      res.status(400).json({
        success: false,
        message: "businessName cannot exceed 120 characters",
      });
      return;
    }
    payload.businessName = businessName;
  }

  if (body.description !== undefined) {
    if (typeof body.description !== "string") {
      res.status(400).json({
        success: false,
        message: "description must be a string",
      });
      return;
    }
    const description = body.description.trim();
    if (description.length > 1000) {
      res.status(400).json({
        success: false,
        message: "description cannot exceed 1000 characters",
      });
      return;
    }
    payload.description = description;
  }

  if (body.businessImage !== undefined) {
    if (typeof body.businessImage !== "string") {
      res.status(400).json({
        success: false,
        message: "businessImage must be a string URL",
      });
      return;
    }
    const businessImage = body.businessImage.trim();
    if (!isValidImageUrl(businessImage)) {
      res.status(400).json({
        success: false,
        message: "businessImage must be a valid http(s) URL or relative path",
      });
      return;
    }
    payload.businessImage = businessImage;
  }

  if (Object.keys(payload).length === 0) {
    res.status(400).json({
      success: false,
      message: "Provide at least one profile field to update",
    });
    return;
  }

  const updated = await UserService.updateOwnProfile(req.user.id, payload);
  if (!updated) {
    res.status(404).json({ success: false, message: "User not found" });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Profile updated successfully",
    data: {
      ...updated,
      id: String(updated._id),
    },
  });
};

const getAllUsers = async (req: Request, res: Response) => {
  const search = getQueryString(req.query.search);
  const roleRaw = getQueryString(req.query.role).toLowerCase();
  const isActiveRaw = getQueryString(req.query.isActive).toLowerCase();
  const pageRaw = getQueryString(req.query.page);
  const limitRaw = getQueryString(req.query.limit);

  const query: TUserQuery = {
    page: 1,
    limit: 10,
  };

  if (search) query.search = search;

  if (roleRaw) {
    if (!VALID_ROLES.includes(roleRaw as TUserRole)) {
      res.status(400).json({
        success: false,
        message: "role query must be one of: customer, manager, admin",
      });
      return;
    }
    query.role = roleRaw as TUserRole;
  }

  if (isActiveRaw !== "") {
    if (isActiveRaw === "true") {
      query.isActive = true;
    } else if (isActiveRaw === "false") {
      query.isActive = false;
    } else {
      res.status(400).json({
        success: false,
        message: "isActive query must be either true or false",
      });
      return;
    }
  }

  if (pageRaw !== "") {
    const parsedPage = Number.parseInt(pageRaw, 10);
    if (Number.isFinite(parsedPage) && parsedPage >= 1) {
      query.page = parsedPage;
    }
  }

  if (limitRaw !== "") {
    const parsedLimit = Number.parseInt(limitRaw, 10);
    if (Number.isFinite(parsedLimit) && parsedLimit >= 1) {
      query.limit = Math.min(parsedLimit, 50);
    }
  }

  const { users, summary, meta } = await UserService.getAllUsers(query);

  res.status(200).json({
    success: true,
    message: "Users retrieved successfully",
    summary,
    meta,
    data: users,
  });
};

const getUserById = async (req: Request<{ id: string }>, res: Response) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    res.status(400).json({ success: false, message: "Invalid user ID" });
    return;
  }

  const user = await UserService.getUserById(id);
  if (!user) {
    res.status(404).json({ success: false, message: "User not found" });
    return;
  }

  res.status(200).json({
    success: true,
    message: "User retrieved successfully",
    data: user,
  });
};

const updateUserRole = async (req: Request<{ id: string }>, res: Response) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    res.status(400).json({ success: false, message: "Invalid user ID" });
    return;
  }

  const body = req.body ?? {};
  const role =
    typeof body.role === "string"
      ? (body.role.trim().toLowerCase() as TUserRole)
      : null;

  if (!role || !VALID_ROLES.includes(role)) {
    res.status(400).json({
      success: false,
      message: "role must be one of: customer, manager, admin",
    });
    return;
  }

  if (req.user && req.user.id === id && role !== "admin") {
    res.status(400).json({
      success: false,
      message: "You cannot remove your own admin role",
    });
    return;
  }

  const updated = await UserService.updateUserRole(id, role);
  if (!updated) {
    res.status(404).json({ success: false, message: "User not found" });
    return;
  }

  res.status(200).json({
    success: true,
    message: `User role updated to ${role}`,
    data: updated,
  });
};

const updateUserStatus = async (req: Request<{ id: string }>, res: Response) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    res.status(400).json({ success: false, message: "Invalid user ID" });
    return;
  }

  const body = req.body ?? {};
  if (typeof body.isActive !== "boolean") {
    res.status(400).json({
      success: false,
      message: "isActive must be a boolean (true or false)",
    });
    return;
  }

  if (req.user && req.user.id === id && body.isActive === false) {
    res.status(400).json({
      success: false,
      message: "You cannot deactivate your own account",
    });
    return;
  }

  const updated = await UserService.updateUserStatus(id, body.isActive);
  if (!updated) {
    res.status(404).json({ success: false, message: "User not found" });
    return;
  }

  res.status(200).json({
    success: true,
    message: body.isActive
      ? "User account activated successfully"
      : "User account deactivated successfully",
    data: updated,
  });
};

export const UserController = {
  getMe,
  updateMe,
  getAllUsers,
  getUserById,
  updateUserRole,
  updateUserStatus,
};