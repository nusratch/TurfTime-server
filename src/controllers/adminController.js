import User from "../models/User.js";
import Booking, { BOOKING_DETAILS } from "../models/Booking.js";
import httpError from "../utils/httpError.js";
import { ROLES } from "../utils/constants.js";
import { escapeRegex, isId } from "../utils/validate.js";

const USERS_PER_PAGE = 10;
const BOOKINGS_SHOWN = 100;

async function findOtherUser(req) {
  if (!isId(req.params.id)) throw httpError(404, "User not found.");
  if (req.params.id === String(req.user._id)) {
    throw httpError(400, "You cannot change your own account here.");
  }
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, "User not found.");
  return user;
}

export async function listUsers(req, res) {
  const askedPage = Number.parseInt(req.query.page, 10) || 1;
  const filter = {};

  if (typeof req.query.q === "string" && req.query.q.trim()) {
    const safe = escapeRegex(req.query.q);
    filter.$or = [
      { name: { $regex: safe, $options: "i" } },
      { email: { $regex: safe, $options: "i" } },
    ];
  }

  const total = await User.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / USERS_PER_PAGE));
  const page = Math.min(Math.max(1, askedPage), totalPages);

  const users = await User.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * USERS_PER_PAGE)
    .limit(USERS_PER_PAGE);

  res.json({
    users: users.map((user) => user.toPublic()),
    total,
    page,
    totalPages,
  });
}

export async function changeRole(req, res) {
  if (!ROLES.includes(req.body.role)) {
    throw httpError(400, "Choose a role: player, owner or admin.");
  }
  const user = await findOtherUser(req);
  user.role = req.body.role;
  await user.save();
  res.json({ user: user.toPublic() });
}

export async function setBlocked(req, res) {
  if (typeof req.body.blocked !== "boolean") {
    throw httpError(400, "Send blocked as true or false.");
  }
  const user = await findOtherUser(req);
  user.isBlocked = req.body.blocked;
  await user.save();
  res.json({ user: user.toPublic() });
}

export async function listAllBookings(req, res) {
  const bookings = await Booking.find({ paidAt: { $ne: null } })
    .sort({ createdAt: -1 })
    .limit(BOOKINGS_SHOWN)
    .populate(BOOKING_DETAILS);

  res.json({ bookings: bookings.map((booking) => booking.toPublic()) });
}
