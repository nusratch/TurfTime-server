import Turf from "../models/Turf.js";
import Booking from "../models/Booking.js";
import Review from "../models/Review.js";
import httpError from "../utils/httpError.js";
import { ALL_HOURS, AREAS, SIZES, TURF_PHOTOS } from "../utils/constants.js";
import { isDateText, todayInDhaka } from "../utils/dates.js";
import { escapeRegex, isId, isText } from "../utils/validate.js";
import { getBookedHours, releaseUnpaidHolds } from "../utils/slots.js";

const TURFS_PER_PAGE = 6;
const DEFAULT_PHOTO = TURF_PHOTOS[1];

function toPublic(turf, bookedHours = []) {
  return {
    id: turf._id,
    owner: turf.owner,
    name: turf.name,
    area: turf.area,
    address: turf.address,
    size: turf.size,
    pricePerHour: turf.pricePerHour,
    description: turf.description,
    facilities: turf.facilities,
    photos: turf.photos.length > 0 ? turf.photos : [DEFAULT_PHOTO],
    openHours: turf.openHours,
    bookedHours,
  };
}

function readTurfForm(body) {
  const { name, area, address, size, pricePerHour, description, facilities, photo } = body;
  const price = Number(pricePerHour);

  if (!isText(name, 60)) throw httpError(400, "Enter the turf name (up to 60 characters).");
  if (!AREAS.includes(area)) throw httpError(400, "Choose an area from the list.");
  if (!isText(address, 120)) throw httpError(400, "Enter the address.");
  if (!SIZES.includes(size)) throw httpError(400, "Choose a pitch size from the list.");
  if (!Number.isInteger(price) || price < 100 || price > 100000) {
    throw httpError(400, "Price per hour must be a whole number from 100 to 100,000.");
  }
  if (!isText(description, 600)) {
    throw httpError(400, "Describe the turf (up to 600 characters).");
  }

  const facilityList = String(facilities || "")
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .slice(0, 10);

  const clean = { name, area, address, size, pricePerHour: price, description, facilities: facilityList };

  const { openHours } = body;
  if (openHours !== undefined) {
    if (!Array.isArray(openHours) || !openHours.every((hour) => ALL_HOURS.includes(hour))) {
      throw httpError(400, "Choose slots from the list.");
    }
    if (openHours.length === 0) throw httpError(400, "Choose at least one slot.");
    clean.openHours = ALL_HOURS.filter((hour) => openHours.includes(hour));
  }

  if (photo) {
    if (!TURF_PHOTOS.includes(photo)) {
      throw httpError(400, "Choose a photo from the list.");
    }
    clean.photos = [photo];
  }

  return clean;
}

async function findOwnTurf(req) {
  if (!isId(req.params.id)) throw httpError(404, "Turf not found.");

  const turf = await Turf.findById(req.params.id);
  if (!turf) throw httpError(404, "Turf not found.");

  const isOwner = String(turf.owner) === String(req.user._id);
  if (!isOwner && req.user.role !== "admin") {
    throw httpError(403, "You can only change your own turfs.");
  }
  return turf;
}

export async function listTurfs(req, res) {
  const { q, area, size, sort } = req.query;
  const askedPage = Number.parseInt(req.query.page, 10) || 1;

  const filter = {};
  if (typeof q === "string" && q.trim()) {
    const match = { $regex: escapeRegex(q), $options: "i" };
    filter.$or = [{ name: match }, { area: match }, { address: match }];
  }
  if (AREAS.includes(area)) filter.area = area;
  if (SIZES.includes(size)) filter.size = size;

  let order = { createdAt: -1, _id: -1 };
  if (sort === "price-low") order = { pricePerHour: 1, _id: 1 };
  if (sort === "price-high") order = { pricePerHour: -1, _id: 1 };

  const total = await Turf.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / TURFS_PER_PAGE));
  const page = Math.min(Math.max(1, askedPage), totalPages);

  const turfs = await Turf.find(filter)
    .sort(order)
    .skip((page - 1) * TURFS_PER_PAGE)
    .limit(TURFS_PER_PAGE);

  const bookedToday = await getBookedHours(
    turfs.map((turf) => turf._id),
    todayInDhaka()
  );

  res.json({
    turfs: turfs.map((turf) => toPublic(turf, bookedToday[String(turf._id)])),
    total,
    page,
    totalPages,
  });
}

export async function countByArea(req, res) {
  const rows = await Turf.aggregate([{ $group: { _id: "$area", count: { $sum: 1 } } }]);
  const counts = {};
  for (const area of AREAS) counts[area] = 0;
  for (const row of rows) counts[row._id] = row.count;
  res.json({ counts });
}

export async function listMyTurfs(req, res) {
  const turfs = await Turf.find({ owner: req.user._id }).sort({ createdAt: -1 });
  res.json({ turfs: turfs.map((turf) => toPublic(turf)) });
}

export async function getTurf(req, res) {
  if (!isId(req.params.id)) throw httpError(404, "Turf not found.");

  const turf = await Turf.findById(req.params.id);
  if (!turf) throw httpError(404, "Turf not found.");

  const date = isDateText(req.query.date) ? req.query.date : todayInDhaka();
  const booked = await getBookedHours([turf._id], date);

  res.json({ turf: toPublic(turf, booked[String(turf._id)]), date });
}

export async function createTurf(req, res) {
  const values = readTurfForm(req.body);
  const turf = await Turf.create({ ...values, owner: req.user._id });
  res.status(201).json({ turf: toPublic(turf) });
}

export async function updateTurf(req, res) {
  const turf = await findOwnTurf(req);
  const values = readTurfForm(req.body);

  if (values.photos && values.photos[0] === turf.photos[0]) {
    delete values.photos;
  }

  Object.assign(turf, values);
  await turf.save();
  res.json({ turf: toPublic(turf) });
}

export async function deleteTurf(req, res) {
  const turf = await findOwnTurf(req);

  await releaseUnpaidHolds();
  const upcoming = await Booking.countDocuments({
    turf: turf._id,
    status: { $in: ["Pending", "Paid", "Approved"] },
    date: { $gte: todayInDhaka() },
  });
  if (upcoming > 0) {
    throw httpError(409, "This turf has upcoming bookings. Finish or cancel them first.");
  }

  await Review.deleteMany({ turf: turf._id });
  await turf.deleteOne();
  res.json({ message: "Turf deleted." });
}
