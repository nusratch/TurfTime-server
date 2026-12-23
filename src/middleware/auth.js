import jwt from "jsonwebtoken";
import User from "../models/User.js";
import httpError from "../utils/httpError.js";
import { COOKIE_NAME } from "../utils/token.js";

export async function verifyToken(req, res, next) {
  const token = req.cookies[COOKIE_NAME];
  if (!token) {
    throw httpError(401, "Please log in first.");
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw httpError(401, "Your login has expired. Please log in again.");
  }

  const user = await User.findById(payload.userId);
  if (!user) {
    throw httpError(401, "This account no longer exists.");
  }
  if (user.isBlocked) {
    throw httpError(403, "This account has been blocked.");
  }

  req.user = user;
  next();
}

export function verifyRole(...allowedRoles) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      throw httpError(403, "You are not allowed to do this.");
    }
    next();
  };
}
