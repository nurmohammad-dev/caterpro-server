import type { Request, Response } from "express";
import type { TUserRole } from "../../middlewares/auth.js";
import { isValidObjectId } from "../category/category.service.js";
import type { TUpdateProfilePayload, TUserQuery } from "./user.interface.js";
import { UserService } from "./user.service.js";

const VALID_ROLES: TUserRole[] = ["customer", "manager", "admin"];

const getQueryString = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const getMe = async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      message: "Authentication required",
    });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Profile retrieved successfully",
    data: req.user,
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

  // Prevent users from tampering with their own role or email
  if (body.role !== undefined || body.email !== undefined) {
    res.status(400).json({
      success: false,
      message: "Role and email cannot be updated from this endpoint",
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
    payload.image = typeof body.image === "string" ? body.image.trim() : "";
  }

  if (payload.name === undefined && payload.image === undefined) {
    res.status(400).json({
      success: false,
      message: "Provide at least one field (name or image) to update",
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
    data: updated,
  });
};

const getAllUsers = async (req: Request, res: Response) => {
  const search = getQueryString(req.query.search);
  const roleRaw = getQueryString(req.query.role).toLowerCase();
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

  // Prevent an admin from accidentally locking themselves out of admin access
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

export const UserController = {
  getMe,
  updateMe,
  getAllUsers,
  getUserById,
  updateUserRole,
};