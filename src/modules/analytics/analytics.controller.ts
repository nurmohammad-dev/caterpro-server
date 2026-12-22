import type { Request, Response } from "express";
import { AnalyticsService } from "./analytics.service.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getQueryString = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const parseMonthsParam = (raw: string): number => {
  if (!raw) return 6;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 6;
  return Math.min(parsed, 24);
};

const getAdminAnalytics = async (req: Request, res: Response) => {
  // TODO (Auth): Restrict this endpoint strictly to Admin role via BetterAuth JWT middleware
  const months = parseMonthsParam(getQueryString(req.query.months));
  const data = await AnalyticsService.getAdminAnalytics(months);

  res.status(200).json({
    success: true,
    message: "Admin analytics retrieved successfully",
    data,
  });
};

const getManagerAnalytics = async (req: Request, res: Response) => {
  // TODO (Auth): Read managerEmail from verified JWT (req.user.email) for Manager role
  const managerEmail = getQueryString(req.query.managerEmail).toLowerCase();
  if (!managerEmail || !EMAIL_REGEX.test(managerEmail)) {
    res.status(400).json({
      success: false,
      message: "A valid managerEmail query parameter is required",
    });
    return;
  }

  const months = parseMonthsParam(getQueryString(req.query.months));
  const data = await AnalyticsService.getManagerAnalytics(managerEmail, months);

  res.status(200).json({
    success: true,
    message: "Manager analytics retrieved successfully",
    data,
  });
};

const getCustomerAnalytics = async (req: Request, res: Response) => {
  // TODO (Auth): Read customerEmail from verified JWT (req.user.email) for Customer role
  const customerEmail = getQueryString(req.query.customerEmail).toLowerCase();
  if (!customerEmail || !EMAIL_REGEX.test(customerEmail)) {
    res.status(400).json({
      success: false,
      message: "A valid customerEmail query parameter is required",
    });
    return;
  }

  const data = await AnalyticsService.getCustomerAnalytics(customerEmail);

  res.status(200).json({
    success: true,
    message: "Customer analytics retrieved successfully",
    data,
  });
};

export const AnalyticsController = {
  getAdminAnalytics,
  getManagerAnalytics,
  getCustomerAnalytics,
};