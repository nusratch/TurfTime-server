import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import User from "../models/User.js";
import httpError from "../utils/httpError.js";
import { isEmail, isText } from "../utils/validate.js";
import {
  clearTokenCookie,
  createToken,
  setTokenCookie,
} from "../utils/token.js";

function sendLogin(res, user, status = 200) {
  setTokenCookie(res, createToken(user._id));
  res.status(status).json({ user: user.toPublic() });
}

export async function register(req, res) {
  const { name, email, password } = req.body;

  if (!isText(name, 60)) throw httpError(400, "Enter your name.");
  if (!isEmail(email)) throw httpError(400, "Enter a valid email.");
  if (typeof password !== "string" || password.length < 6) {
    throw httpError(400, "Password must be at least 6 characters.");
  }

  const normalizedEmail = email.toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });

  if (existing) {
    throw httpError(409, "An account with this email already exists.");
  }

  let user;

  try {
    user = await User.create({
      name,
      email: normalizedEmail,
      passwordHash: await bcrypt.hash(password, 10),
      role: "player",
    });
  } catch (error) {
    if (error.code === 11000) {
      throw httpError(409, "An account with this email already exists.");
    }
    throw error;
  }

  sendLogin(res, user, 201);
}

export async function login(req, res) {
  const { email, password } = req.body;

  if (!isEmail(email) || typeof password !== "string") {
    throw httpError(400, "Enter your email and password.");
  }

  const user = await User.findOne({
    email: email.toLowerCase(),
  });

  const passwordMatches =
    user &&
    user.passwordHash &&
    (await bcrypt.compare(password, user.passwordHash));

  if (!passwordMatches) {
    throw httpError(401, "Wrong email or password.");
  }

  if (user.isBlocked) {
    throw httpError(403, "This account has been blocked.");
  }

  sendLogin(res, user);
}

export async function googleLogin(req, res) {
  const { credential } = req.body;

  if (!process.env.GOOGLE_CLIENT_ID) {
    throw httpError(503, "Google sign in is not available right now.");
  }

  if (typeof credential !== "string" || !credential) {
    throw httpError(400, "Google sign in did not finish. Try again.");
  }

  let profile;

  try {
    const googleClient = new OAuth2Client(
      process.env.GOOGLE_CLIENT_ID
    );

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    profile = ticket.getPayload();
  } catch {
    throw httpError(401, "Google sign in could not be verified.");
  }

  if (
    !profile ||
    !profile.sub ||
    !profile.email ||
    profile.email_verified !== true
  ) {
    throw httpError(401, "Your Google email is not verified.");
  }

  const normalizedEmail = profile.email.toLowerCase();

  let user = await User.findOne({ email: normalizedEmail });

  if (user) {
    if (user.isBlocked) {
      throw httpError(403, "This account has been blocked.");
    }

    if (user.googleId && user.googleId !== profile.sub) {
      throw httpError(409, "This email is linked to another Google account.");
    }

    if (!user.googleId) {
      user.googleId = profile.sub;
      await user.save();
    }
  } else {
    try {
      user = await User.create({
        name: profile.name || normalizedEmail.split("@")[0],
        email: normalizedEmail,
        googleId: profile.sub,
        role: "player",
      });
    } catch (error) {
      if (error.code === 11000) {
        user = await User.findOne({ email: normalizedEmail });

        if (!user || (user.googleId && user.googleId !== profile.sub)) {
          throw httpError(409, "An account with this email already exists.");
        }

        if (user.isBlocked) {
          throw httpError(403, "This account has been blocked.");
        }

        if (!user.googleId) {
          user.googleId = profile.sub;
          await user.save();
        }
      } else {
        throw error;
      }
    }
  }

  sendLogin(res, user);
}

export function logout(req, res) {
  clearTokenCookie(res);
  res.json({ message: "Logged out." });
}

export function getMe(req, res) {
  res.json({ user: req.user.toPublic() });
}