import Booking from "../models/Booking.js";
import { PENDING_HOLD_MINUTES } from "./constants.js";

export async function releaseUnpaidHolds() {
  const cutoff = new Date(Date.now() - PENDING_HOLD_MINUTES * 60 * 1000);
  await Booking.updateMany(
    { status: "Pending", active: true, createdAt: { $lt: cutoff } },
    { status: "Cancelled", active: false }
  );
}

export async function getBookedHours(turfIds, date) {
  await releaseUnpaidHolds();

  const bookings = await Booking.find({ turf: { $in: turfIds }, date, active: true }).select(
    "turf hour"
  );

  const hoursByTurf = {};
  for (const booking of bookings) {
    const key = String(booking.turf);
    if (!hoursByTurf[key]) hoursByTurf[key] = [];
    hoursByTurf[key].push(booking.hour);
  }
  return hoursByTurf;
}
