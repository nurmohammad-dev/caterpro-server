import { Router } from "express";
import { PackageController } from "./package.controller.js";

const router = Router();

router.get("/", PackageController.getAllPackages);
router.get("/:id", PackageController.getPackageById);

router.post("/", PackageController.createPackage);
router.patch("/:id", PackageController.updatePackage);
router.delete("/:id", PackageController.deletePackage);

export const packageRoutes = router;