import { Router } from "express";
import {
  createReview,
  deleteReview,
  listMyReviews,
  updateReview,
} from "../controllers/reviewController.js";
import { verifyRole, verifyToken } from "../middleware/auth.js";

const router = Router();

router.use(verifyToken);

router.get("/mine", verifyRole("player"), listMyReviews);
router.post("/", verifyRole("player"), createReview);
router.put("/:id", verifyRole("player", "admin"), updateReview);
router.delete("/:id", verifyRole("player", "admin"), deleteReview);

export default router;
