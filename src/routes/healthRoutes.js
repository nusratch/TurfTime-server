import { Router } from "express";
import mongoose from "mongoose";

const router = Router();

router.get("/", (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;

  res.json({
    status: "ok",
    database: databaseConnected ? "connected" : "not connected",
  });
});

export default router;
