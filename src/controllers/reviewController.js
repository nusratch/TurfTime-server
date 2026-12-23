import Review from "../models/Review.js";
import Turf from "../models/Turf.js";
import httpError from "../utils/httpError.js";
import { isId, isText } from "../utils/validate.js";

function shorten(value, fields) {
  if (!value || !value._id || !value.name) return value;
  const short = { id: value._id };
  for (const field of fields) short[field] = value[field];
  return short;
}

function toPublic(review) {
  return {
    id: review._id,
    turf: shorten(review.turf, ["name", "area", "photos"]),
    player: shorten(review.player, ["name"]),
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt,
  };
}

function readReviewForm(body) {
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw httpError(400, "Choose a rating from 1 to 5.");
  }
  if (!isText(body.comment, 500)) {
    throw httpError(400, "Write a few words (up to 500 characters).");
  }
  return { rating, comment: body.comment };
}

async function findOwnReview(req) {
  if (!isId(req.params.id)) throw httpError(404, "Review not found.");

  const review = await Review.findById(req.params.id);
  if (!review) throw httpError(404, "Review not found.");

  const isWriter = String(review.player) === String(req.user._id);
  if (!isWriter && req.user.role !== "admin") {
    throw httpError(403, "You can only change your own reviews.");
  }
  return review;
}

export async function listTurfReviews(req, res) {
  if (!isId(req.params.id)) throw httpError(404, "Turf not found.");
  const reviews = await Review.find({ turf: req.params.id })
    .sort({ createdAt: -1 })
    .populate("player", "name");
  res.json({ reviews: reviews.map(toPublic) });
}

export async function listMyReviews(req, res) {
  const reviews = await Review.find({ player: req.user._id })
    .sort({ createdAt: -1 })
    .populate("turf", "name area photos");
  res.json({ reviews: reviews.map(toPublic) });
}

export async function createReview(req, res) {
  const values = readReviewForm(req.body);

  if (!isId(req.body.turfId)) throw httpError(400, "Choose a turf.");
  const turf = await Turf.findById(req.body.turfId);
  if (!turf) throw httpError(404, "Turf not found.");

  try {
    const review = await Review.create({ ...values, turf: turf._id, player: req.user._id });
    res.status(201).json({ review: toPublic(review) });
  } catch (error) {
    if (error.code === 11000) {
      throw httpError(409, "You have already reviewed this turf. Edit your review instead.");
    }
    throw error;
  }
}

export async function updateReview(req, res) {
  const review = await findOwnReview(req);
  Object.assign(review, readReviewForm(req.body));
  await review.save();
  res.json({ review: toPublic(review) });
}

export async function deleteReview(req, res) {
  const review = await findOwnReview(req);
  await review.deleteOne();
  res.json({ message: "Review deleted." });
}
