import jwt from "jsonwebtoken";

const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

export const COOKIE_NAME = "token";

export function createToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

export function setTokenCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SEVEN_DAYS,
  });
}

export function clearTokenCookie(res) {
  res.clearCookie(COOKIE_NAME);
}
