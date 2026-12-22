import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import {
  CategoryService,
  isValidObjectId,
} from "../category/category.service.js";
import type {
  TMenuItem,
  TPackage,
  TPackageQuery,
  TPackageSortOption,
} from "./package.interface.js";
import { PackageService } from "./package.service.js";

type TMenuNormalizeResult =
  | { ok: true; items: TMenuItem[] }
  | { ok: false; message: string };

const parseMenuItems = (rawItems: unknown): TMenuNormalizeResult => {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return {
      ok: false,
      message: "At least one menu item is required inside the package",
    };
  }

  const items: TMenuItem[] = [];

  for (let i = 0; i < rawItems.length; i++) {
    const raw = rawItems[i];
    if (!raw || typeof raw !== "object") {
      return { ok: false, message: `Menu item #${i + 1} must be an object` };
    }

    const item = raw as Record<string, unknown>;
    const name = typeof item.name === "string" ? item.name.trim() : "";
    const description =
      typeof item.description === "string" ? item.description.trim() : "";
    const category =
      typeof item.category === "string" ? item.category.trim() : "";
    const image = typeof item.image === "string" ? item.image.trim() : "";
    const id =
      typeof item.id === "string" && item.id.trim()
        ? item.id.trim()
        : randomUUID();

    if (!name || !description || !category) {
      return {
        ok: false,
        message: `Menu item #${i + 1} requires name, description, and category`,
      };
    }

    items.push({ id, name, description, category, image });
  }

  return { ok: true, items };
};

const parseImages = (rawImages: unknown): string[] => {
  if (!Array.isArray(rawImages)) return [];
  return rawImages
    .filter((img): img is string => typeof img === "string")
    .map((img) => img.trim())
    .filter(Boolean);
};

const getQueryString = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const getAllPackages = async (req: Request, res: Response) => {
  // Express 5 req.query is read-only; extract string values safely
  const search = getQueryString(req.query.search);
  const category = getQueryString(req.query.category);
  const minPriceRaw = getQueryString(req.query.minPrice);
  const maxPriceRaw = getQueryString(req.query.maxPrice);
  const sortRaw = getQueryString(req.query.sort);
  const featuredRaw = getQueryString(req.query.featured);
  const includeUnavailableRaw = getQueryString(req.query.includeUnavailable);
  const mineRaw = getQueryString(req.query.mine);
  const managerEmailRaw = getQueryString(req.query.managerEmail);
  const pageRaw = getQueryString(req.query.page);
  const limitRaw = getQueryString(req.query.limit);

  const query: TPackageQuery = {
    page: 1,
    limit: 9,
  };

  if (search) query.search = search;
  if (category) query.category = category;

  // Validate numeric price range bounds
  if (minPriceRaw !== "") {
    const minPrice = Number(minPriceRaw);
    if (!Number.isFinite(minPrice) || minPrice < 0) {
      res.status(400).json({
        success: false,
        message: "minPrice must be a non-negative number",
      });
      return;
    }
    query.minPrice = minPrice;
  }

  if (maxPriceRaw !== "") {
    const maxPrice = Number(maxPriceRaw);
    if (!Number.isFinite(maxPrice) || maxPrice < 0) {
      res.status(400).json({
        success: false,
        message: "maxPrice must be a non-negative number",
      });
      return;
    }
    query.maxPrice = maxPrice;
  }

  if (
    query.minPrice !== undefined &&
    query.maxPrice !== undefined &&
    query.minPrice > query.maxPrice
  ) {
    res.status(400).json({
      success: false,
      message: "minPrice cannot be greater than maxPrice",
    });
    return;
  }

  // Allow only supported sort values
  const allowedSorts: TPackageSortOption[] = [
    "price_asc",
    "price_desc",
    "newest",
  ];
  if (sortRaw && allowedSorts.includes(sortRaw as TPackageSortOption)) {
    query.sort = sortRaw as TPackageSortOption;
  }

  if (featuredRaw === "true") {
    query.featured = true;
  }

  // Restrict mine=true to authenticated managers and admins
  if (mineRaw === "true") {
    if (
      !req.user ||
      (req.user.role !== "manager" && req.user.role !== "admin")
    ) {
      res.status(403).json({
        success: false,
        message: "Only managers and admins can list their own packages",
      });
      return;
    }
    query.managerEmail = req.user.email;
  } else if (managerEmailRaw) {
    if (!req.user || req.user.role !== "admin") {
      res.status(403).json({
        success: false,
        message: "Only admins can filter packages by another manager email",
      });
      return;
    }
    query.managerEmail = managerEmailRaw.toLowerCase();
  }

  // Restrict unavailable packages to admins and the owning manager
  if (includeUnavailableRaw === "true") {
    if (req.user?.role === "admin") {
      query.includeUnavailable = true;
    } else if (req.user?.role === "manager") {
      query.includeUnavailable = true;
      query.managerEmail = req.user.email;
    } else {
      res.status(403).json({
        success: false,
        message: "Only managers and admins can view unavailable packages",
      });
      return;
    }
  }

  // Parse and clamp pagination parameters to safe ranges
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

  const { packages, meta } = await PackageService.getAllPackages(query);

  res.status(200).json({
    success: true,
    message: "Packages retrieved successfully",
    meta,
    data: packages,
  });
};

const getPackageById = async (req: Request<{ id: string }>, res: Response) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    res.status(400).json({ success: false, message: "Invalid package ID" });
    return;
  }

  const pkg = await PackageService.getPackageById(id);
  if (!pkg) {
    res.status(404).json({ success: false, message: "Package not found" });
    return;
  }

  if (pkg.isAvailable === false) {
    const isAdmin = req.user?.role === "admin";
    const isOwnerManager =
      req.user?.role === "manager" &&
      String(pkg.managerEmail ?? "").toLowerCase() === req.user.email;

    if (!isAdmin && !isOwnerManager) {
      res.status(404).json({ success: false, message: "Package not found" });
      return;
    }
  }

  res.status(200).json({
    success: true,
    message: "Package retrieved successfully",
    data: pkg,
  });
};

const createPackage = async (req: Request, res: Response) => {
  if (!req.user) {
    res
      .status(401)
      .json({ success: false, message: "Authentication required" });
    return;
  }

  const body = req.body ?? {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const categoryId =
    typeof body.categoryId === "string" ? body.categoryId.trim() : "";
  const image = typeof body.image === "string" ? body.image.trim() : "";
  const images = parseImages(body.images);
  const additionalInfo =
    typeof body.additionalInfo === "string" ? body.additionalInfo.trim() : "";
  const businessName =
    typeof body.businessName === "string" ? body.businessName.trim() : "";

  // Managers always own the packages they create; admins may assign a manager email
  const requestedManagerEmail =
    typeof body.managerEmail === "string"
      ? body.managerEmail.trim().toLowerCase()
      : "";
  const managerEmail =
    req.user.role === "admin" && requestedManagerEmail
      ? requestedManagerEmail
      : req.user.email;

  const isAvailable =
    typeof body.isAvailable === "boolean" ? body.isAvailable : true;
  const isFeatured =
    typeof body.isFeatured === "boolean" ? body.isFeatured : false;

  const pricePerPerson = Number(body.pricePerPerson);
  const minGuests = Number(body.minGuests);

  if (!name || !description || !categoryId) {
    res.status(400).json({
      success: false,
      message: "Package name, description, and categoryId are required",
    });
    return;
  }

  if (!isValidObjectId(categoryId)) {
    res.status(400).json({ success: false, message: "Invalid categoryId" });
    return;
  }

  if (!Number.isFinite(pricePerPerson) || pricePerPerson <= 0) {
    res.status(400).json({
      success: false,
      message: "pricePerPerson must be a positive number",
    });
    return;
  }

  if (!Number.isInteger(minGuests) || minGuests < 1) {
    res.status(400).json({
      success: false,
      message: "minGuests must be an integer of at least 1",
    });
    return;
  }

  const menuResult = parseMenuItems(body.menuItems);
  if (!menuResult.ok) {
    res.status(400).json({ success: false, message: menuResult.message });
    return;
  }

  const category = await CategoryService.getCategoryById(categoryId);
  if (!category) {
    res.status(404).json({
      success: false,
      message: "Selected catering category not found",
    });
    return;
  }

  const created = await PackageService.createPackage({
    name,
    description,
    categoryId: category._id,
    categoryName: String(category.name),
    image,
    images,
    pricePerPerson,
    minGuests,
    menuItems: menuResult.items,
    additionalInfo,
    businessName,
    managerEmail,
    isAvailable,
    isFeatured,
  });

  res.status(201).json({
    success: true,
    message: "Package created successfully",
    data: created,
  });
};

const updatePackage = async (req: Request<{ id: string }>, res: Response) => {
  if (!req.user) {
    res
      .status(401)
      .json({ success: false, message: "Authentication required" });
    return;
  }

  const { id } = req.params;
  if (!isValidObjectId(id)) {
    res.status(400).json({ success: false, message: "Invalid package ID" });
    return;
  }

  const existing = await PackageService.getPackageById(id);
  if (!existing) {
    res.status(404).json({ success: false, message: "Package not found" });
    return;
  }

  if (
    req.user.role === "manager" &&
    String(existing.managerEmail ?? "").toLowerCase() !== req.user.email
  ) {
    res.status(403).json({
      success: false,
      message: "Forbidden: you can only update your own packages",
    });
    return;
  }

  const body = req.body ?? {};
  const updateFields: Partial<TPackage> = {};

  if (body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      res
        .status(400)
        .json({ success: false, message: "Package name cannot be empty" });
      return;
    }
    updateFields.name = name;
  }

  if (body.description !== undefined) {
    const description =
      typeof body.description === "string" ? body.description.trim() : "";
    if (!description) {
      res.status(400).json({
        success: false,
        message: "Package description cannot be empty",
      });
      return;
    }
    updateFields.description = description;
  }

  if (body.categoryId !== undefined) {
    const categoryId =
      typeof body.categoryId === "string" ? body.categoryId.trim() : "";
    if (!isValidObjectId(categoryId)) {
      res.status(400).json({ success: false, message: "Invalid categoryId" });
      return;
    }
    const category = await CategoryService.getCategoryById(categoryId);
    if (!category) {
      res.status(404).json({
        success: false,
        message: "Selected catering category not found",
      });
      return;
    }
    updateFields.categoryId = category._id;
    updateFields.categoryName = String(category.name);
  }

  if (body.pricePerPerson !== undefined) {
    const pricePerPerson = Number(body.pricePerPerson);
    if (!Number.isFinite(pricePerPerson) || pricePerPerson <= 0) {
      res.status(400).json({
        success: false,
        message: "pricePerPerson must be a positive number",
      });
      return;
    }
    updateFields.pricePerPerson = pricePerPerson;
  }

  if (body.minGuests !== undefined) {
    const minGuests = Number(body.minGuests);
    if (!Number.isInteger(minGuests) || minGuests < 1) {
      res.status(400).json({
        success: false,
        message: "minGuests must be an integer of at least 1",
      });
      return;
    }
    updateFields.minGuests = minGuests;
  }

  if (body.menuItems !== undefined) {
    const menuResult = parseMenuItems(body.menuItems);
    if (!menuResult.ok) {
      res.status(400).json({ success: false, message: menuResult.message });
      return;
    }
    updateFields.menuItems = menuResult.items;
  }

  if (body.image !== undefined) {
    updateFields.image = typeof body.image === "string" ? body.image.trim() : "";
  }

  if (body.images !== undefined) {
    updateFields.images = parseImages(body.images);
  }

  if (body.additionalInfo !== undefined) {
    updateFields.additionalInfo =
      typeof body.additionalInfo === "string" ? body.additionalInfo.trim() : "";
  }

  if (body.businessName !== undefined) {
    updateFields.businessName =
      typeof body.businessName === "string" ? body.businessName.trim() : "";
  }

  if (body.isAvailable !== undefined) {
    if (typeof body.isAvailable !== "boolean") {
      res
        .status(400)
        .json({ success: false, message: "isAvailable must be a boolean" });
      return;
    }
    updateFields.isAvailable = body.isAvailable;
  }

  if (body.isFeatured !== undefined) {
    if (typeof body.isFeatured !== "boolean") {
      res
        .status(400)
        .json({ success: false, message: "isFeatured must be a boolean" });
      return;
    }
    updateFields.isFeatured = body.isFeatured;
  }

  if (Object.keys(updateFields).length === 0) {
    res.status(400).json({
      success: false,
      message: "Provide at least one valid field to update",
    });
    return;
  }

  updateFields.updatedAt = new Date();
  const updated = await PackageService.updatePackage(id, updateFields);

  if (!updated) {
    res.status(404).json({ success: false, message: "Package not found" });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Package updated successfully",
    data: updated,
  });
};

const deletePackage = async (req: Request<{ id: string }>, res: Response) => {
  if (!req.user) {
    res
      .status(401)
      .json({ success: false, message: "Authentication required" });
    return;
  }

  const { id } = req.params;
  if (!isValidObjectId(id)) {
    res.status(400).json({ success: false, message: "Invalid package ID" });
    return;
  }

  const existing = await PackageService.getPackageById(id);
  if (!existing) {
    res.status(404).json({ success: false, message: "Package not found" });
    return;
  }

  if (
    req.user.role === "manager" &&
    String(existing.managerEmail ?? "").toLowerCase() !== req.user.email
  ) {
    res.status(403).json({
      success: false,
      message: "Forbidden: you can only delete your own packages",
    });
    return;
  }

  const hasBookings = await PackageService.hasBookingsForPackage(id);
  if (hasBookings) {
    res.status(409).json({
      success: false,
      message:
        "Cannot delete a package linked to existing bookings. Mark it unavailable instead.",
    });
    return;
  }

  const result = await PackageService.deletePackage(id);
  if (result.deletedCount === 0) {
    res.status(404).json({ success: false, message: "Package not found" });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Package deleted successfully",
    data: { deletedId: id },
  });
};

export const PackageController = {
  getAllPackages,
  getPackageById,
  createPackage,
  updatePackage,
  deletePackage,
};