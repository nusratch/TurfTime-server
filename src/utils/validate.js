import mongoose from "mongoose";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmail(value) {
  return typeof value === "string" && EMAIL_PATTERN.test(value);
}

export function isText(value, max = 200) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max;
}

export function isId(value) {
  return typeof value === "string" && mongoose.isValidObjectId(value);
}

export function escapeRegex(text) {
  return text.trim().slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
