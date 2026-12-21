import type { Request, Response } from "express";
import { CategoryService, isValidObjectId } from "./category.service.js";
import type { TCategory } from "./category.interface.js";

const getAllCategories = async (_req: Request, res: Response) => {
  const categories = await CategoryService.getAllCategories();
  res.status(200).json({
    success: true,
    message: "Categories retrieved successfully",
    data: categories,
  });
};

const getCategoryById = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    res.status(400).json({ success: false, message: "Invalid category ID" });
    return;
  }

  const category = await CategoryService.getCategoryById(id);
  if (!category) {
    res.status(404).json({ success: false, message: "Category not found" });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Category retrieved successfully",
    data: category,
  });
};

const createCategory = async (req: Request, res: Response) => {
  const body = req.body ?? {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const image = typeof body.image === "string" ? body.image.trim() : "";

  if (!name || !description) {
    res.status(400).json({
      success: false,
      message: "Category name and description are required",
    });
    return;
  }

  const existing = await CategoryService.findCategoryByName(name);
  if (existing) {
    res.status(409).json({
      success: false,
      message: "A category with this name already exists",
    });
    return;
  }

  const category = await CategoryService.createCategory({
    name,
    description,
    image,
  });

  res.status(201).json({
    success: true,
    message: "Category created successfully",
    data: category,
  });
};

const updateCategory = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    res.status(400).json({ success: false, message: "Invalid category ID" });
    return;
  }

  const body = req.body ?? {};
  const updateFields: Partial<TCategory> = {};

  if (body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      res
        .status(400)
        .json({ success: false, message: "Category name cannot be empty" });
      return;
    }

    const existing = await CategoryService.findCategoryByName(name, id);
    if (existing) {
      res.status(409).json({
        success: false,
        message: "Another category with this name already exists",
      });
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
        message: "Category description cannot be empty",
      });
      return;
    }
    updateFields.description = description;
  }

  if (body.image !== undefined) {
    updateFields.image =
      typeof body.image === "string" ? body.image.trim() : "";
  }

  if (Object.keys(updateFields).length === 0) {
    res.status(400).json({
      success: false,
      message: "Provide at least one field (name, description, or image) to update",
    });
    return;
  }

  updateFields.updatedAt = new Date();
  const updated = await CategoryService.updateCategory(id, updateFields);

  if (!updated) {
    res.status(404).json({ success: false, message: "Category not found" });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Category updated successfully",
    data: updated,
  });
};

const deleteCategory = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    res.status(400).json({ success: false, message: "Invalid category ID" });
    return;
  }

  const result = await CategoryService.deleteCategory(id);
  if (result.deletedCount === 0) {
    res.status(404).json({ success: false, message: "Category not found" });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Category deleted successfully",
    data: { deletedId: id },
  });
};

export const CategoryController = {
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};