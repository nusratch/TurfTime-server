import mongoose from "mongoose";
import { ALL_HOURS, AREAS, SIZES } from "../utils/constants.js";

const turfSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    name: { type: String, required: true, trim: true },
    area: { type: String, required: true, enum: AREAS },
    address: { type: String, required: true, trim: true },
    size: { type: String, required: true, enum: SIZES },
    pricePerHour: { type: Number, required: true, min: 100 },
    description: { type: String, required: true, trim: true },
    facilities: { type: [String], default: [] },
    photos: { type: [String], default: [] },

    // The slots the owner offers. Older turfs without this field are open all day.
    openHours: { type: [Number], default: () => [...ALL_HOURS] },
  },
  { timestamps: true, collection: "turfs" }
);

export default mongoose.model("Turf", turfSchema);
