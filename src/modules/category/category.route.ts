import { Router } from "express";
import { verifyAdmin, verifyToken } from "../../middlewares/auth.js";
import { CategoryController } from "./category.controller.js";

const router = Router();

// Public routes for homepage and package filter dropdowns
router.get("/", CategoryController.getAllCategories);
router.get("/:id", CategoryController.getCategoryById);

// Admin-only category management routes
router.post("/", verifyToken, verifyAdmin, CategoryController.createCategory);
router.patch(
  "/:id",
  verifyToken,
  verifyAdmin,
  CategoryController.updateCategory
);
router.delete(
  "/:id",
  verifyToken,
  verifyAdmin,
  CategoryController.deleteCategory
);

export const categoryRoutes = router;