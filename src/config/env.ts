import dotenv from "dotenv";

dotenv.config();

const requireEnv = (key: string): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};

const stripTrailingSlash = (url: string): string => url.replace(/\/+$/, "");

const clientUrl = stripTrailingSlash(
  process.env.CLIENT_URL || "http://localhost:3000"
);

export const env = {
  PORT: Number(process.env.PORT) || 5000,
  NODE_ENV: process.env.NODE_ENV || "development",
  MONGODB_URI: requireEnv("MONGODB_URI"),
  DB_NAME: process.env.DB_NAME || "caterpro",
  CLIENT_URL: clientUrl,
  SERVER_URL: stripTrailingSlash(
    process.env.SERVER_URL || "http://localhost:5000"
  ),
  BETTER_AUTH_URL: stripTrailingSlash(
    process.env.BETTER_AUTH_URL || clientUrl
  ),
  STRIPE_SECRET_KEY: (process.env.STRIPE_SECRET_KEY ?? "").trim(),
  STRIPE_WEBHOOK_SECRET: (process.env.STRIPE_WEBHOOK_SECRET ?? "").trim(),
  STRIPE_CURRENCY: (process.env.STRIPE_CURRENCY ?? "bdt").trim().toLowerCase(),
  GEMINI_API_KEY: (process.env.GEMINI_API_KEY ?? "").trim(),
  GEMINI_MODEL: (process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite").trim(),
} as const;