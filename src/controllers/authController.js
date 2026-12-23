import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import User from "../models/User.js";
import httpError from "../utils/httpError.js";
import { SIGNUP_ROLES } from "../utils/constants.js";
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

// The role in the database is the real one. The role chosen on the login
// form is only compared with it, so choosing "admin" never makes anyone an admin.
function checkChosenRole(user, chosenRole) {
  if (chosenRole && chosenRole !== user.role) {
    throw httpError(403, `This account is registered as ${user.role}. Choose ${user.role} and try again.`);
  }
}

// Players and owners can sign up freely. An admin also needs the secret code from .env.
function checkSignUpRole(role, adminCode) {
  if (SIGNUP_ROLES.includes(role)) return;
  if (role !== "admin") throw httpError(400, "Choose player, owner or admin.");

  const secret = process.env.ADMIN_SIGNUP_CODE;
  if (!secret || adminCode !== secret) {
    throw httpError(403, "The admin code is not correct.");
  }
}

export async function register(req, res) {
  const { name, email, password, role, adminCode } = req.body;

  if (!isText(name, 60)) throw httpError(400, "Enter your name.");
  if (!isEmail(email)) throw httpError(400, "Enter a valid email.");
  if (typeof password !== "string" || password.length < 6) {
    throw httpError(400, "Password must be at least 6 characters.");
  }
  checkSignUpRole(role, adminCode);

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
      role,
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
  const { email, password, role } = req.body;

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

  checkChosenRole(user, role);
  sendLogin(res, user);
}

export async function googleLogin(req, res) {
  const { credential, role } = req.body;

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

    checkChosenRole(user, role);

    if (!user.googleId) {
      user.googleId = profile.sub;
      await user.save();
    }
  } else {
    if (!SIGNUP_ROLES.includes(role)) {
      throw httpError(403, "No admin account uses this Google email. Sign up as admin with email and password.");
    }

    try {
      user = await User.create({
        name: profile.name || normalizedEmail.split("@")[0],
        email: normalizedEmail,
        googleId: profile.sub,
        role,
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