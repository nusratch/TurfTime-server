import { Router } from "express";
import {
  countByArea,
  createTurf,
  deleteTurf,
  getTurf,
  listMyTurfs,
  listTurfs,
  updateTurf,
} from "../controllers/turfController.js";
import { listTurfReviews } from "../controllers/reviewController.js";
import { verifyRole, verifyToken } from "../middleware/auth.js";

const router = Router();

router.get("/", listTurfs);
router.get("/areas", countByArea);

router.get("/mine", verifyToken, verifyRole("owner"), listMyTurfs);
router.post("/", verifyToken, verifyRole("owner"), createTurf);
router.put("/:id", verifyToken, verifyRole("owner", "admin"), updateTurf);
router.delete("/:id", verifyToken, verifyRole("owner", "admin"), deleteTurf);

router.get("/:id", getTurf);
router.get("/:id/reviews", listTurfReviews);

export default router;
