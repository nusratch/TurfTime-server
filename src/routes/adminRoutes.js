import { Router } from "express";
import {
  changeRole,
  listAllBookings,
  listUsers,
  setBlocked,
} from "../controllers/adminController.js";
import { verifyRole, verifyToken } from "../middleware/auth.js";

const router = Router();

router.use(verifyToken, verifyRole("admin"));

router.get("/users", listUsers);
router.patch("/users/:id/role", changeRole);
router.patch("/users/:id/block", setBlocked);
router.get("/bookings", listAllBookings);

export default router;
