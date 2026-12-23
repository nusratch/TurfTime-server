import { Router } from "express";
import { getMe, googleLogin, login, logout, register } from "../controllers/authController.js";
import { verifyToken } from "../middleware/auth.js";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.post("/google", googleLogin);
router.post("/logout", logout);
router.get("/me", verifyToken, getMe);

export default router;
