import { Router } from "express";
import { AiController } from "./ai.controller.js";

const router = Router();

// Public assistant route (consider adding rate limiting before production deployment)
router.post("/recommend", AiController.recommendPackages);

export const aiRoutes = router;