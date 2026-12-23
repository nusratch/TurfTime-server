import mongoose from "mongoose";
import { STATUSES, TURF_PHOTOS } from "../utils/constants.js";

const bookingSchema = new mongoose.Schema(
  {
    turf: { type: mongoose.Schema.Types.ObjectId, ref: "Turf", required: true },
    player: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    date: { type: String, required: true },
    hour: { type: Number, required: true },
    amount: { type: Number, required: true },

    status: { type: String, enum: STATUSES, default: "Pending" },

    active: { type: Boolean, default: true },

    stripeSessionId: { type: String },
    stripePaymentId: { type: String },
    paidAt: { type: Date },
    refunded: { type: Boolean, default: false },
  },
  { timestamps: true }
);

bookingSchema.index(
  { turf: 1, date: 1, hour: 1 },
  { unique: true, partialFilterExpression: { active: true } }
);

bookingSchema.index({ owner: 1, date: -1 });
bookingSchema.index({ player: 1, date: -1 });

export const BOOKING_DETAILS = [
  { path: "turf", select: "name area address photos size" },
  { path: "player", select: "name email" },
];

const DELETED_TURF = {
  id: null,
  name: "Deleted turf",
  area: "",
  address: "",
  size: "",
  photos: [TURF_PHOTOS[1]],
};

bookingSchema.methods.toPublic = function () {
  let turf = this.turf;
  if (this.populated("turf")) {
    turf = turf
      ? { id: turf._id, name: turf.name, area: turf.area, address: turf.address, size: turf.size, photos: turf.photos }
      : DELETED_TURF;
  }

  let player = this.player;
  if (this.populated("player") && player) {
    player = { id: player._id, name: player.name, email: player.email };
  }

  return {
    id: this._id,
    turf,
    player,
    date: this.date,
    hour: this.hour,
    amount: this.amount,
    status: this.status,
    paid: Boolean(this.paidAt),
    refunded: this.refunded,
    createdAt: this.createdAt,
  };
};

export default mongoose.model("Booking", bookingSchema);
