/**
 * Task mongoose model.
 * Collection: teamChain_tasks
 */

import mongoose from "mongoose";

const milestoneSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    reward: { type: String, required: true },
    deadline: { type: String, required: true },
    description: { type: String, required: true },
  },
  { _id: false },
);

const taskSchema = new mongoose.Schema(
  {
    // Smart contract task ID (uint256 as string) - unique per task
    contractId: { type: String, required: true, index: true },
    // Kept in sync with contractId; the frontend reads task.id
    id: { type: String, required: true, index: true },
    projectName: { type: String, required: true },
    objective: { type: String, required: true },
    category: {
      type: String,
      enum: [
        "Smart Contracts",
        "Frontend",
        "Backend",
        "Security Audit",
        "Design / UX",
        "Documentation",
      ],
      required: true,
    },
    effort: { type: String, default: "" },
    minReputation: { type: String, default: "" },
    roles: { type: [String], default: [] },
    skills: { type: [String], required: true },
    description: { type: String, required: true },
    milestones: { type: [milestoneSchema], default: null },
    badges: { type: [String], default: [] },
    stakeRequired: { type: String, default: "0" },
    reward: { type: String, default: "0" },
    owner: {
      type: String,
      required: true,
      set: v => (typeof v === "string" ? v.toLowerCase() : v),
      index: true,
    },
  },
  {
    collection: "teamChain_tasks",
    timestamps: true,
  },
);

export const Task = mongoose.models.Task ?? mongoose.model("Task", taskSchema);
