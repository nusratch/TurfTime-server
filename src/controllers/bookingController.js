import Booking, { BOOKING_DETAILS } from "../models/Booking.js";
import Turf from "../models/Turf.js";
import httpError from "../utils/httpError.js";
import getStripe from "../utils/stripe.js";
import { FIRST_HOUR, LAST_HOUR, MAX_DAYS_AHEAD, MAX_UNPAID_HOLDS, STATUSES } from "../utils/constants.js";
import { addDays, hasStarted, isDateText, todayInDhaka } from "../utils/dates.js";
import { isId } from "../utils/validate.js";
import { releaseUnpaidHolds } from "../utils/slots.js";

async function findBooking(id) {
  if (!isId(id)) throw httpError(404, "Booking not found.");
  const booking = await Booking.findById(id);
  if (!booking) throw httpError(404, "Booking not found.");
  return booking;
}

export async function createBooking(req, res) {
  const { turfId, date } = req.body;
  const hour = Number(req.body.hour);

  if (!isId(turfId)) throw httpError(400, "Choose a turf.");
  if (!isDateText(date)) throw httpError(400, "Choose a day.");
  if (!Number.isInteger(hour) || hour < FIRST_HOUR || hour > LAST_HOUR) {
    throw httpError(400, "Choose a start time from the list.");
  }

  if (hasStarted(date, hour)) {
    throw httpError(400, "That hour has already passed. Choose a later one.");
  }
  if (date > addDays(todayInDhaka(), MAX_DAYS_AHEAD)) {
    throw httpError(400, `You can book up to ${MAX_DAYS_AHEAD} days ahead.`);
  }

  const turf = await Turf.findById(turfId);
  if (!turf) throw httpError(404, "Turf not found.");
  if (!turf.openHours.includes(hour)) {
    throw httpError(400, "The owner does not offer that slot. Choose another.");
  }

  await releaseUnpaidHolds();

  const unpaid = await Booking.countDocuments({ player: req.user._id, status: "Pending" });
  if (unpaid >= MAX_UNPAID_HOLDS) {
    throw httpError(409, "Pay for or cancel your unpaid bookings before making another.");
  }

  try {
    const booking = await Booking.create({
      turf: turf._id,
      owner: turf.owner,
      player: req.user._id,
      date,
      hour,
      amount: turf.pricePerHour,
    });
    res.status(201).json({ booking: booking.toPublic() });
  } catch (error) {
    if (error.code === 11000) {
      throw httpError(409, "That hour was just booked. Please choose another.");
    }
    throw error;
  }
}

export async function startCheckout(req, res) {
  await releaseUnpaidHolds();

  const booking = await findBooking(req.params.id);
  if (String(booking.player) !== String(req.user._id)) {
    throw httpError(403, "This is not your booking.");
  }
  if (booking.status !== "Pending") {
    throw httpError(409, "This booking is no longer waiting for payment.");
  }

  const stripe = getStripe();

  if (booking.stripeSessionId) {
    const earlier = await stripe.checkout.sessions.retrieve(booking.stripeSessionId);
    if (earlier.status === "open") {
      return res.json({ url: earlier.url });
    }
  }

  const turf = await Turf.findById(booking.turf);
  if (!turf) throw httpError(404, "This turf is no longer listed.");
  const clientUrl = process.env.CLIENT_URL;

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: req.user.email,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "bdt",
          unit_amount: booking.amount * 100,
          product_data: { name: `${turf.name}, ${booking.date} at ${booking.hour}:00` },
        },
      },
    ],
    metadata: { bookingId: String(booking._id) },
    success_url: `${clientUrl}/bookings/${booking._id}?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${clientUrl}/bookings/${booking._id}`,
  });

  booking.stripeSessionId = session.id;
  await booking.save();

  res.json({ url: session.url });
}

function isPaidInFull(booking, session) {
  return (
    session.payment_status === "paid" &&
    session.metadata?.bookingId === String(booking._id) &&
    session.amount_total === booking.amount * 100
  );
}

// Used by the webhook and by confirmPayment. They can run at the same moment,
// so the update only works while the booking is still Pending.
async function savePayment(booking, session) {
  const payment = { paidAt: new Date(), stripePaymentId: session.payment_intent };

  const paid = await Booking.findOneAndUpdate(
    { _id: booking._id, status: "Pending" },
    { ...payment, status: "Paid" },
    { returnDocument: "after" }
  );
  if (paid) return paid;

  const latest = await Booking.findById(booking._id);
  if (latest.paidAt) return latest;

  // The booking was cancelled before the money arrived, so send it back.
  // The key makes Stripe refund only once, even if this runs twice.
  await getStripe().refunds.create(
    { payment_intent: session.payment_intent },
    { idempotencyKey: `late-refund-${booking._id}` }
  );
  return Booking.findByIdAndUpdate(
    booking._id,
    { ...payment, refunded: true },
    { returnDocument: "after" }
  );
}

// Stripe calls this address itself, so a payment is saved even if the player closes the page.
export async function stripeWebhook(req, res) {
  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    throw httpError(503, "STRIPE_WEBHOOK_SECRET is missing.");
  }

  let event;
  try {
    // The signature proves that the message came from Stripe.
    event = getStripe().webhooks.constructEvent(
      req.body,
      req.headers["stripe-signature"],
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch {
    throw httpError(400, "The webhook signature is not valid.");
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const bookingId = session.metadata?.bookingId;
    const booking = isId(bookingId) ? await Booking.findById(bookingId) : null;

    if (booking && isPaidInFull(booking, session)) {
      await savePayment(booking, session);
    }
  }

  res.json({ received: true });
}

export async function confirmPayment(req, res) {
  const booking = await findBooking(req.params.id);
  if (String(booking.player) !== String(req.user._id)) {
    throw httpError(403, "This is not your booking.");
  }

  if (booking.paidAt) {
    return res.json({ booking: booking.toPublic() });
  }
  if (!booking.stripeSessionId) {
    throw httpError(402, "The payment was not completed.");
  }

  const stripe = getStripe();
  const session = await stripe.checkout.sessions.retrieve(booking.stripeSessionId);

  if (!isPaidInFull(booking, session)) {
    throw httpError(402, "The payment was not completed.");
  }

  const saved = await savePayment(booking, session);
  res.json({ booking: saved.toPublic() });
}

export async function listMyBookings(req, res) {
  await releaseUnpaidHolds();
  const bookings = await Booking.find({ player: req.user._id })
    .sort({ date: -1, hour: -1 })
    .populate(BOOKING_DETAILS);
  res.json({ bookings: bookings.map((booking) => booking.toPublic()) });
}

export async function listOwnerBookings(req, res) {
  const bookings = await Booking.find({ owner: req.user._id, paidAt: { $ne: null } })
    .sort({ date: -1, hour: -1 })
    .populate(BOOKING_DETAILS);
  res.json({ bookings: bookings.map((booking) => booking.toPublic()) });
}

export async function getBooking(req, res) {
  const booking = await findBooking(req.params.id);

  const userId = String(req.user._id);
  const allowed =
    String(booking.player) === userId ||
    String(booking.owner) === userId ||
    req.user.role === "admin";
  if (!allowed) throw httpError(403, "This is not your booking.");

  await booking.populate(BOOKING_DETAILS);
  res.json({ booking: booking.toPublic() });
}

export async function changeStatus(req, res) {
  const booking = await findBooking(req.params.id);
  const next = req.body.status;
  const current = booking.status;

  if (!STATUSES.includes(next)) {
    throw httpError(400, "Choose a status from the list.");
  }

  const userId = String(req.user._id);
  const isPlayer = String(booking.player) === userId;
  const isOwner = String(booking.owner) === userId && req.user.role === "owner";
  const isAdmin = req.user.role === "admin";

  let allowed = false;

  if (isOwner && current === "Paid" && next === "Approved") allowed = true;
  if (isOwner && current === "Approved" && next === "Completed") allowed = true;

  const canStillCancel = ["Pending", "Paid", "Approved"].includes(current);
  if ((isPlayer || isOwner || isAdmin) && canStillCancel && next === "Cancelled") {
    allowed = true;
  }

  if (!allowed) {
    throw httpError(403, `You cannot change this booking from ${current} to ${next}.`);
  }

  if (next === "Cancelled" && !isOwner && !isAdmin && hasStarted(booking.date, booking.hour)) {
    throw httpError(409, "This game has already started, so it cannot be cancelled.");
  }

  const change = { status: next };
  if (next === "Cancelled") change.active = false;

  const changed = await Booking.findOneAndUpdate({ _id: booking._id, status: current }, change, {
    returnDocument: "after",
  });
  if (!changed) {
    throw httpError(409, "This booking was just changed. Reload the page and try again.");
  }

  if (next === "Cancelled" && changed.paidAt && !changed.refunded && changed.stripePaymentId) {
    await getStripe().refunds.create({ payment_intent: changed.stripePaymentId });
    changed.refunded = true;
    await changed.save();
  }

  await changed.populate(BOOKING_DETAILS);
  res.json({ booking: changed.toPublic() });
}
