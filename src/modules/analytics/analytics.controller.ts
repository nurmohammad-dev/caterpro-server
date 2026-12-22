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
  const months = parseMonthsParam(getQueryString(req.query.months));
  const data = await AnalyticsService.getAdminAnalytics(months);

  res.status(200).json({
    success: true,
    message: "Admin analytics retrieved successfully",
    data,
  });
};

const getManagerAnalytics = async (req: Request, res: Response) => {
  if (!req.user) {
    res
      .status(401)
      .json({ success: false, message: "Authentication required" });
    return;
  }

  const requestedEmail = getQueryString(req.query.managerEmail).toLowerCase();
  let managerEmail = req.user.email;

  if (req.user.role === "admin") {
    if (!requestedEmail || !EMAIL_REGEX.test(requestedEmail)) {
      res.status(400).json({
        success: false,
        message: "A valid managerEmail query parameter is required",
      });
      return;
    }
    managerEmail = requestedEmail;
  } else if (requestedEmail && requestedEmail !== req.user.email) {
    res.status(403).json({
      success: false,
      message: "Forbidden: you can only view your own analytics",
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
  if (!req.user) {
    res
      .status(401)
      .json({ success: false, message: "Authentication required" });
    return;
  }

  const requestedEmail = getQueryString(req.query.customerEmail).toLowerCase();
  let customerEmail = req.user.email;

  if (req.user.role === "admin") {
    if (!requestedEmail || !EMAIL_REGEX.test(requestedEmail)) {
      res.status(400).json({
        success: false,
        message: "A valid customerEmail query parameter is required",
      });
      return;
    }
    customerEmail = requestedEmail;
  } else if (requestedEmail && requestedEmail !== req.user.email) {
    res.status(403).json({
      success: false,
      message: "Forbidden: you can only view your own analytics",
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