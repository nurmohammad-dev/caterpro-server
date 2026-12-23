import { Router } from "express";
import { verifyAdmin, verifyToken } from "../../middlewares/auth.js";
import { UserController } from "./user.controller.js";

const router = Router();

// Register /me before /:id so Express does not treat "me" as a user ID parameter
router.get("/me", verifyToken, UserController.getMe);
router.patch("/me", verifyToken, UserController.updateMe);

// Admin-only user, role, and account status management routes
router.get("/", verifyToken, verifyAdmin, UserController.getAllUsers);
router.get("/:id", verifyToken, verifyAdmin, UserController.getUserById);
router.patch(
  "/:id/role",
  verifyToken,
  verifyAdmin,
  UserController.updateUserRole
);
router.patch(
  "/:id/status",
  verifyToken,
  verifyAdmin,
  UserController.updateUserStatus
);

export const userRoutes = router;