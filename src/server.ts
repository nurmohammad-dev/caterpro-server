import express, { type Express, type Request, type Response } from "express";
import { env } from "./config/env.js";
import { closeDB, connectDB } from "./config/db.js";

const app: Express = express();

app.get("/", (_req: Request, res: Response) => {
  res.send("CaterPro Server is running!");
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