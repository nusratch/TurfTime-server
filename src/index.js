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
import { getStats } from "./controllers/statsController.js";
import { verifyToken } from "./middleware/auth.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";
import Booking from "./models/Booking.js";
import getStripe from "./utils/stripe.js";

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));

app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const signature = req.headers["stripe-signature"];

    if (!process.env.STRIPE_WEBHOOK_SECRET) {
      return res.status(503).send("Stripe webhook is not configured.");
    }

    let event;

    try {
      const stripe = getStripe();
      event = stripe.webhooks.constructEvent(
        req.body,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (error) {
      console.error("Stripe webhook signature error:", error.message);
      return res.status(400).send("Invalid Stripe webhook signature.");
    }

    try {
      if (
        event.type === "checkout.session.completed" ||
        event.type === "checkout.session.async_payment_succeeded"
      ) {
        const session = event.data.object;

        if (session.payment_status !== "paid") {
          return res.json({ received: true });
        }

        const bookingId = session.metadata?.bookingId;
        const paymentIntent =
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id;

        if (!bookingId || !paymentIntent) {
          return res.status(400).send("Missing booking or payment information.");
        }

        const booking = await Booking.findById(bookingId);

        if (!booking) {
          const stripe = getStripe();
          await stripe.refunds.create(
            { payment_intent: paymentIntent },
            { idempotencyKey: `missing-booking-${event.id}` }
          );
          return res.json({ received: true });
        }

        const validPayment =
          session.currency === "bdt" &&
          session.amount_total === booking.amount * 100;

        if (!validPayment) {
          return res.status(400).send("Payment amount or currency does not match.");
        }

        if (booking.paidAt) {
          return res.json({ received: true });
        }

        const paid = await Booking.findOneAndUpdate(
          { _id: booking._id, status: "Pending", paidAt: { $exists: false } },
          {
            status: "Paid",
            paidAt: new Date(),
            stripePaymentId: paymentIntent,
            stripeSessionId: session.id,
          },
          { returnDocument: "after" }
        );

        if (!paid) {
          const latest = await Booking.findById(booking._id);

          if (!latest?.paidAt) {
            const stripe = getStripe();
            await stripe.refunds.create(
              { payment_intent: paymentIntent },
              { idempotencyKey: `late-payment-${event.id}` }
            );

            if (latest) {
              latest.refunded = true;
              await latest.save();
            }
          }
        }
      }

      return res.json({ received: true });
    } catch (error) {
      console.error("Stripe webhook processing error:", error);
      return res.status(500).send("Webhook processing failed.");
    }
  }
);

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

  if (!process.env.STRIPE_SECRET_KEY) {
    console.warn("STRIPE_SECRET_KEY is missing. Payment is off.");
  }

  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    console.warn("STRIPE_WEBHOOK_SECRET is missing. Webhook payments are off.");
  }

  if (!process.env.GOOGLE_CLIENT_ID) {
    console.warn("GOOGLE_CLIENT_ID is missing. Google login is off.");
  }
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