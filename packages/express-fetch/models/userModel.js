/**
 * User mongoose model.
 * Collection: teamChain_users
 */

import mongoose from "mongoose";

const descriptionSchema = new mongoose.Schema(
  {
    header: { type: String, required: true },
    summary: { type: String, required: true },
    points: { type: [String], required: true },
    footer: { type: String, required: true },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    walletAddress: {
      type: String,
      required: true,
      // Store addresses consistently in lowercase
      set: v => (typeof v === "string" ? v.toLowerCase() : v),
      index: true,
    },
    name: { type: String, required: true },
    email: { type: String, required: true },
    github: { type: String, required: true },
    linkedin: { type: String, required: true },
    role: {
      type: String,
      enum: ["Developer", "Designer", "Project Manager"],
      required: true,
    },
    profilePicture: { type: String, required: true },
    description: { type: descriptionSchema, required: true },
    skills: { type: [String], required: true },
    owner: {
      type: String,
      required: true,
      set: v => (typeof v === "string" ? v.toLowerCase() : v),
      index: true,
    },
  },
  {
    collection: "teamChain_users",
    timestamps: true,
  },
);

export const User = mongoose.models.User ?? mongoose.model("User", userSchema);
