import cors from "cors";
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { env } from "./config/env.js";
import { closeDB, connectDB } from "./config/db.js";
import { userRoutes } from "./modules/user/user.route.js";
import { categoryRoutes } from "./modules/category/category.route.js";
import { packageRoutes } from "./modules/package/package.route.js";
import { bookingRoutes } from "./modules/booking/booking.route.js";
import { reviewRoutes } from "./modules/review/review.route.js";
import { PaymentController } from "./modules/payment/payment.controller.js";
import { paymentRoutes } from "./modules/payment/payment.route.js";
import { analyticsRoutes } from "./modules/analytics/analytics.route.js";
import { aiRoutes } from "./modules/ai/ai.route.js";

const app: Express = express();

const allowedOrigins = Array.from(
  new Set(["http://localhost:3000", env.CLIENT_URL])
);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Stripe webhook must receive the raw Buffer body before express.json() parses requests
app.post(
  "/api/v1/payments/webhook",
  express.raw({ type: "application/json" }),
  PaymentController.handleStripeWebhook
);

app.use(express.json());

app.get("/", (_req: Request, res: Response) => {
  res.send("CaterPro Server is running!");
});

app.use("/api/v1/users", userRoutes);
app.use("/api/v1/categories", categoryRoutes);
app.use("/api/v1/packages", packageRoutes);
app.use("/api/v1/bookings", bookingRoutes);
app.use("/api/v1/reviews", reviewRoutes);
app.use("/api/v1/payments", paymentRoutes);
app.use("/api/v1/analytics", analyticsRoutes);
app.use("/api/v1/ai", aiRoutes);

// 404 handler for unmatched routes
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
    path: req.originalUrl,
  });
});

// Global error handler (Express 5 forwards rejected async errors here automatically)
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  const message = err instanceof Error ? err.message : "Something went wrong";
  res.status(500).json({ success: false, message });
});

async function bootstrap() {
  try {
    await connectDB();

    const server = app.listen(env.PORT, (error?: Error) => {
      if (error) {
        console.error("Failed to start server:", error);
        process.exit(1);
      }
      console.log(
        `CaterPro Server listening on port ${env.PORT} (${env.NODE_ENV})`
      );
    });

    process.on("SIGINT", async () => {
      await closeDB();
      server.close(() => process.exit(0));
    });
  } catch (error) {
    console.error("Failed to connect to MongoDB:", error);
    process.exit(1);
  }
}

bootstrap();