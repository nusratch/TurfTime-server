import Stripe from "stripe";
import httpError from "./httpError.js";

let stripe = null;

export default function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw httpError(503, "Online payment is not available right now. Please try again later.");
  }
  if (!stripe) {
    stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  }
  return stripe;
}
