import { Router } from "express";
import { AnalyticsController } from "./analytics.controller.js";

const router = Router();

// TODO (Auth): Protect each route with verifyToken and matching role middleware
router.get("/admin", AnalyticsController.getAdminAnalytics);
router.get("/manager", AnalyticsController.getManagerAnalytics);
router.get("/customer", AnalyticsController.getCustomerAnalytics);

export const analyticsRoutes = router;