import { Router } from "express";
import {
  changeStatus,
  confirmPayment,
  createBooking,
  getBooking,
  listMyBookings,
  listOwnerBookings,
  startCheckout,
} from "../controllers/bookingController.js";
import { verifyRole, verifyToken } from "../middleware/auth.js";

const router = Router();

router.use(verifyToken);

router.post("/", verifyRole("player"), createBooking);
router.get("/mine", verifyRole("player"), listMyBookings);
router.get("/owner", verifyRole("owner"), listOwnerBookings);
router.get("/:id", getBooking);
router.post("/:id/checkout", verifyRole("player"), startCheckout);
router.post("/:id/confirm", verifyRole("player"), confirmPayment);
router.patch("/:id/status", changeStatus);

export default router;
