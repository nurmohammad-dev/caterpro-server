import "dotenv/config";
import express, { type Express, type Request, type Response } from "express";

const app: Express = express();
const port = Number(process.env.PORT) || 5000;

app.get("/", (_req: Request, res: Response) => {
  res.send("CaterPro Server is running!");
});

app.listen(port, (error?: Error) => {
  if (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
  console.log(`CaterPro Server listening on port ${port}`);
});