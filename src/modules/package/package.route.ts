import { Router } from "express";
import {
  optionalAuth,
  verifyManagerOrAdmin,
  verifyToken,
} from "../../middlewares/auth.js";
import { PackageController } from "./package.controller.js";

const router = Router();

// Public browsing routes (optionalAuth enables owner/admin unavailable filters)
router.get("/", optionalAuth, PackageController.getAllPackages);
router.get("/:id", optionalAuth, PackageController.getPackageById);

// Manager (own packages) and Admin routes
router.post(
  "/",
  verifyToken,
  verifyManagerOrAdmin,
  PackageController.createPackage
);
router.patch(
  "/:id",
  verifyToken,
  verifyManagerOrAdmin,
  PackageController.updatePackage
);
router.delete(
  "/:id",
  verifyToken,
  verifyManagerOrAdmin,
  PackageController.deletePackage
);

export const packageRoutes = router;