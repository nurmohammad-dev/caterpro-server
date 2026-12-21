import dotenv from "dotenv";

dotenv.config();

const requireEnv = (key: string): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};

export const env = {
  PORT: Number(process.env.PORT) || 5000,
  NODE_ENV: process.env.NODE_ENV || "development",
  MONGODB_URI: requireEnv("MONGODB_URI"),
  DB_NAME: process.env.DB_NAME || "cater-pro",
  CLIENT_URL: process.env.CLIENT_URL || "http://localhost:3000",
  SERVER_URL: process.env.SERVER_URL || "http://localhost:5000",
  STRIPE_SECRET_KEY: (process.env.STRIPE_SECRET_KEY ?? "").trim(),
  STRIPE_WEBHOOK_SECRET: (process.env.STRIPE_WEBHOOK_SECRET ?? "").trim(),
  STRIPE_CURRENCY: (process.env.STRIPE_CURRENCY ?? "bdt").trim().toLowerCase(),
} as const;