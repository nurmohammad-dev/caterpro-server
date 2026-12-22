import { Router } from "express";
import {
  requireRoles,
  verifyAdmin,
  verifyManagerOrAdmin,
  verifyToken,
} from "../../middlewares/auth.js";
import { AnalyticsController } from "./analytics.controller.js";

const router = Router();

router.get(
  "/admin",
  verifyToken,
  verifyAdmin,
  AnalyticsController.getAdminAnalytics
);
router.get(
  "/manager",
  verifyToken,
  verifyManagerOrAdmin,
  AnalyticsController.getManagerAnalytics
);
router.get(
  "/customer",
  verifyToken,
  requireRoles("customer", "admin"),
  AnalyticsController.getCustomerAnalytics
);

export const analyticsRoutes = router;