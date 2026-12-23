import type { NextFunction, Request, Response } from "express";
import { createRemoteJWKSet, errors, jwtVerify, type JWTPayload } from "jose";
import { ObjectId } from "mongodb";
import { getCollections } from "../config/db.js";
import { env } from "../config/env.js";

export type TUserRole = "customer" | "manager" | "admin";

export type TAuthUser = {
  id: string;
  name: string;
  email: string;
  role: TUserRole;
  image: string;
  isActive: boolean;
};

declare global {
  namespace Express {
    interface Request {
      user?: TAuthUser;
    }
  }
}

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

// Better Auth exposes asymmetric public keys at /api/auth/jwks (default EdDSA)
const jwks = createRemoteJWKSet(
  new URL(`${env.BETTER_AUTH_URL}/api/auth/jwks`)
);

const resolveRole = (value: unknown): TUserRole => {
  if (value === "admin" || value === "manager" || value === "customer") {
    return value;
  }
  return "customer";
};

const extractBearerToken = (req: Request): string | null => {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  return token || null;
};

const verifyJwtAndLoadUser = async (
  token: string
): Promise<TAuthUser | null> => {
  const { payload } = await jwtVerify<JWTPayload & Record<string, unknown>>(
    token,
    jwks,
    {
      issuer: env.BETTER_AUTH_URL,
      audience: env.BETTER_AUTH_URL,
      algorithms: ["EdDSA", "ES256", "RS256"],
    }
  );

  const tokenUserId =
    typeof payload.id === "string" && payload.id.trim()
      ? payload.id.trim()
      : typeof payload.sub === "string"
        ? payload.sub.trim()
        : "";
  const tokenEmail =
    typeof payload.email === "string"
      ? payload.email.trim().toLowerCase()
      : "";

  if (!tokenUserId || !tokenEmail) {
    return null;
  }

  // Look up the live user document so role and active status updates take effect immediately
  const { usersCollection } = await getCollections();
  const userDoc =
    ObjectId.isValid(tokenUserId) && OBJECT_ID_REGEX.test(tokenUserId)
      ? await usersCollection.findOne({ _id: new ObjectId(tokenUserId) })
      : await usersCollection.findOne({ email: tokenEmail });

  if (!userDoc) {
    return null;
  }

  const dbEmail = String(userDoc.email ?? "").trim().toLowerCase();
  if (!dbEmail || dbEmail !== tokenEmail) {
    return null;
  }

  return {
    id: String(userDoc._id),
    name: String(userDoc.name ?? ""),
    email: dbEmail,
    role: resolveRole(userDoc.role),
    image: typeof userDoc.image === "string" ? userDoc.image : "",
    isActive: userDoc.isActive !== false,
  };
};

export const verifyToken = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({
      success: false,
      message: "Authentication token is required",
    });
    return;
  }

  try {
    const user = await verifyJwtAndLoadUser(token);
    if (!user) {
      res.status(401).json({
        success: false,
        message: "User account not found or token is invalid",
      });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({
        success: false,
        message:
          "Your account has been deactivated. Please contact an administrator.",
      });
      return;
    }

    req.user = user;
    next();
  } catch (error) {
    if (error instanceof errors.JWTExpired) {
      res.status(401).json({
        success: false,
        message: "Authentication token has expired",
      });
      return;
    }

    if (error instanceof errors.JOSEError) {
      res.status(401).json({
        success: false,
        message: "Invalid authentication token",
      });
      return;
    }

    console.error("JWT verification error:", error);
    res.status(503).json({
      success: false,
      message: "Unable to verify authentication token against auth server",
    });
  }
};

// Attaches req.user when a valid active Bearer token is present, without blocking anonymous requests
export const optionalAuth = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }

  try {
    const user = await verifyJwtAndLoadUser(token);
    if (user && user.isActive) {
      req.user = user;
    }
  } catch {
    // Ignore invalid/expired tokens on public routes
  }

  next();
};

export const requireRoles = (...allowedRoles: TUserRole[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: "Forbidden: you do not have permission for this action",
      });
      return;
    }

    next();
  };
};

export const verifyAdmin = requireRoles("admin");
export const verifyManagerOrAdmin = requireRoles("manager", "admin");