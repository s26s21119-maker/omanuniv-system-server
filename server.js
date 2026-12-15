// API server entry point: security middleware, CORS, routes, error handling and start-up.
import "dotenv/config";                       // load variables from the .env file
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import examRoutes from "./routes/examRoutes.js";
import resultRoutes from "./routes/resultRoutes.js";
import locationRoutes from "./routes/locationRoutes.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";

const app = express();
app.set("trust proxy", 1);
app.use(helmet());   // adds secure HTTP headers

// Websites allowed to call this API (CLIENT_URL can contain several addresses separated by commas)
const configuredOrigins = (process.env.CLIENT_URL || "http://localhost:5173,http://localhost:5174")
  .split(",")
  .map(value => value.trim())
  .filter(Boolean);

const corsOptions = {
  origin(origin, callback) {
    // Requests without an Origin header (health checks, server-to-server) are allowed.
    if (!origin) return callback(null, true);

    const isConfiguredOrigin = configuredOrigins.includes(origin);
    // During development any localhost address is accepted
    const isLocalDevelopmentOrigin = process.env.NODE_ENV !== "production" &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

    if (isConfiguredOrigin || isLocalDevelopmentOrigin) return callback(null, true);
    return callback(new Error("Origin is not allowed by CORS"));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));      // answer browser pre-flight requests
app.use(express.json({ limit: "1mb" }));  // read JSON request bodies

// Routes. The auth routes are rate limited (100 requests per 15 minutes) against password guessing.
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 100 }), authRoutes);
app.use("/api/exams", examRoutes);
app.use("/api/results", resultRoutes);
app.use("/api/location", locationRoutes);
app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "OmanUniv API" }));   // used by hosting health checks

// Must stay last: unknown routes first, then the central error handler
app.use(notFound);
app.use(errorHandler);

// Connect to MongoDB first, then start listening
const PORT = process.env.PORT || 5000;
connectDB().then(() => app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`)));
