import Booking from "../models/Booking.js";
import Turf from "../models/Turf.js";
import User from "../models/User.js";
import { addDays, todayInDhaka } from "../utils/dates.js";

function sum(bookings) {
  return bookings.reduce((total, booking) => total + booking.amount, 0);
}

function isKept(booking) {
  return Boolean(booking.paidAt) && !booking.refunded;
}

export async function getStats(req, res) {
  const today = todayInDhaka();
  const userId = req.user._id;

  if (req.user.role === "player") {
    const mine = await Booking.find({ player: userId });
    return res.json({
      upcoming: mine.filter((b) => ["Paid", "Approved"].includes(b.status) && b.date >= today).length,
      played: mine.filter((b) => b.status === "Completed").length,
      spent: sum(mine.filter(isKept)),
    });
  }

  if (req.user.role === "owner") {
    const month = today.slice(0, 8);
    const thisMonth = await Booking.find({
      owner: userId,
      date: { $gte: month + "01", $lte: month + "31" },
    });
    return res.json({
      waiting: await Booking.countDocuments({ owner: userId, status: { $in: ["Paid", "Approved"] } }),
      bookingsThisMonth: thisMonth.filter(isKept).length,
      earnedThisMonth: sum(thisMonth.filter(isKept)),
      turfs: await Turf.countDocuments({ owner: userId }),
    });
  }

  const days = [];
  for (let i = 6; i >= 0; i--) {
    const day = addDays(today, -i);
    const start = new Date(day + "T00:00:00+06:00");
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    days.push({
      date: day,
      count: await Booking.countDocuments({
        createdAt: { $gte: start, $lt: end },
        paidAt: { $ne: null },
      }),
    });
  }

  const kept = await Booking.find({ paidAt: { $ne: null }, refunded: false }).select("amount");
  res.json({
    users: await User.countDocuments(),
    turfs: await Turf.countDocuments(),
    bookings: await Booking.countDocuments({ paidAt: { $ne: null } }),
    payments: sum(kept),
    bookingsPerDay: days,
  });
}
