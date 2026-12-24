import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import connectDB from "./config/db.js";
import healthRoutes from "./routes/healthRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import turfRoutes from "./routes/turfRoutes.js";
import bookingRoutes from "./routes/bookingRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import { stripeWebhook } from "./controllers/bookingController.js";
import { getStats } from "./controllers/statsController.js";
import { verifyToken } from "./middleware/auth.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));


app.post("/api/payments/webhook", express.raw({ type: "application/json" }), stripeWebhook);

app.use(express.json());

app.use((req, res, next) => {
  req.body = req.body || {};
  next();
});

app.use(cookieParser());

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/turfs", turfRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/admin", adminRoutes);
app.get("/api/stats", verifyToken, getStats);

app.use(notFound);
app.use(errorHandler);

function checkSettings() {
  for (const name of ["MONGODB_URI", "JWT_SECRET", "CLIENT_URL"]) {
    if (!process.env[name]) {
      throw new Error(`${name} is missing. Add it to the .env file.`);
    }
  }
  if (!process.env.STRIPE_SECRET_KEY) console.warn("STRIPE_SECRET_KEY is missing. Payment is off.");
  if (!process.env.GOOGLE_CLIENT_ID) console.warn("GOOGLE_CLIENT_ID is missing. Google login is off.");
}

try {
  checkSettings();
  await connectDB();
  app.listen(PORT, (error) => {
    if (error) {
      console.error("Could not start the server:", error.message);
      process.exit(1);
    }
    console.log(`Server running on http://localhost:${PORT}`);
  });
} catch (error) {
  console.error("Could not start the server:", error.message);
  process.exit(1);
}
