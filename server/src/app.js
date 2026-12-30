import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { pool } from "./lib/db.js";
import { authenticate } from "./middleware/auth.js";
import jobsRouter from "./routes/jobs.js";

const configuredOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const vercelOrigins = [
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
  process.env.VERCEL_URL,
]
  .filter(Boolean)
  .map((origin) => origin.startsWith("http") ? origin : `https://${origin}`);
const allowedOrigins = [...new Set([...configuredOrigins, ...vercelOrigins])];

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet());
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use("/api", rateLimit({ windowMs: 60_000, limit: 60 }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", async (_req, res) => {
  await pool.query("SELECT 1");
  return res.json({ status: "ok" });
});

app.get("/api/auth/me", authenticate, (req, res) => {
  return res.json({ user: req.auth });
});

app.use("/api/jobs", jobsRouter);

app.use((_req, res) => {
  return res.status(404).json({ error: "Route not found." });
});

export function getErrorDiagnostic(error) {
  return {
    name: error?.name,
    code: error?.code ?? error?.cause?.code,
  };
}

app.use((error, _req, res, _next) => {
  console.error("API request failed.", error);
  if (res.headersSent) return;
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500
    ? error.status
    : 500;
  const diagnostic = status === 500 ? getErrorDiagnostic(error) : null;
  return res.status(status).json({
    error: status === 500 ? "Internal server error." : error.message,
    ...(diagnostic ? { diagnostic } : {}),
    ...(status === 500 && process.env.NODE_ENV !== "production"
      ? { detail: error.message }
      : {}),
  });
});

export default app;
