import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema(
  {
    turf: { type: mongoose.Schema.Types.ObjectId, ref: "Turf", required: true },
    player: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true, maxlength: 500 },
  },
  { timestamps: true }
);

reviewSchema.index({ turf: 1, player: 1 }, { unique: true });

export default mongoose.model("Review", reviewSchema);
