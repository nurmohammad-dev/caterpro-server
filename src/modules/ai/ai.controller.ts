import type { Request, Response } from "express";
import { env } from "../../config/env.js";
import type { TAiRecommendRequest } from "./ai.interface.js";
import { AiService } from "./ai.service.js";

const MAX_MESSAGE_LENGTH = 1000;

const getErrorStatus = (error: unknown): number | null => {
  if (typeof error === "object" && error !== null && "status" in error) {
    const status = (error as Record<string, unknown>).status;
    if (typeof status === "number" && Number.isInteger(status)) {
      return status;
    }
  }
  return null;
};

const recommendPackages = async (req: Request, res: Response) => {
  const body = req.body ?? {};
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!message) {
    res.status(400).json({
      success: false,
      message: "message is required",
    });
    return;
  }

  if (message.length > MAX_MESSAGE_LENGTH) {
    res.status(400).json({
      success: false,
      message: `message cannot exceed ${MAX_MESSAGE_LENGTH} characters`,
    });
    return;
  }

  if (!env.GEMINI_API_KEY) {
    res.status(500).json({
      success: false,
      message: "GEMINI_API_KEY is not configured in server .env",
    });
    return;
  }

  const payload: TAiRecommendRequest = { message };

  if (typeof body.eventType === "string" && body.eventType.trim()) {
    payload.eventType = body.eventType.trim().slice(0, 100);
  }

  if (typeof body.category === "string" && body.category.trim()) {
    payload.category = body.category.trim().slice(0, 100);
  }

  if (
    body.guestCount !== undefined &&
    body.guestCount !== null &&
    body.guestCount !== ""
  ) {
    if (typeof body.guestCount === "boolean") {
      res.status(400).json({
        success: false,
        message: "guestCount must be a positive integer",
      });
      return;
    }
    const guestCount = Number(body.guestCount);
    if (!Number.isInteger(guestCount) || guestCount < 1) {
      res.status(400).json({
        success: false,
        message: "guestCount must be a positive integer",
      });
      return;
    }
    payload.guestCount = guestCount;
  }

  if (
    body.budgetPerPerson !== undefined &&
    body.budgetPerPerson !== null &&
    body.budgetPerPerson !== ""
  ) {
    if (typeof body.budgetPerPerson === "boolean") {
      res.status(400).json({
        success: false,
        message: "budgetPerPerson must be a positive number",
      });
      return;
    }
    const budgetPerPerson = Number(body.budgetPerPerson);
    if (!Number.isFinite(budgetPerPerson) || budgetPerPerson <= 0) {
      res.status(400).json({
        success: false,
        message: "budgetPerPerson must be a positive number",
      });
      return;
    }
    payload.budgetPerPerson = budgetPerPerson;
  }

  if (
    body.totalBudget !== undefined &&
    body.totalBudget !== null &&
    body.totalBudget !== ""
  ) {
    if (typeof body.totalBudget === "boolean") {
      res.status(400).json({
        success: false,
        message: "totalBudget must be a positive number",
      });
      return;
    }
    const totalBudget = Number(body.totalBudget);
    if (!Number.isFinite(totalBudget) || totalBudget <= 0) {
      res.status(400).json({
        success: false,
        message: "totalBudget must be a positive number",
      });
      return;
    }
    payload.totalBudget = totalBudget;
  }

  try {
    const result = await AiService.recommendPackages(payload);

    res.status(200).json({
      success: true,
      message: "AI catering recommendations generated successfully",
      data: result,
    });
  } catch (error) {
    console.error("AI recommendation error:", error);
    const status = getErrorStatus(error);

    if (status === 429) {
      res.status(429).json({
        success: false,
        message: "AI rate limit reached. Please wait a moment and try again.",
      });
      return;
    }

    const errorMessage =
      error instanceof Error ? error.message : "Failed to generate AI response";

    res.status(502).json({
      success: false,
      message: errorMessage,
    });
  }
};

export const AiController = {
  recommendPackages,
};