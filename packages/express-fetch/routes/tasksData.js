import express from "express"
import rateLimit from "express-rate-limit"

import { authMiddleware } from "../middlewares/authMiddleware.js"
import { ownershipMiddleware } from "../middlewares/ownershipMiddleware.js"
import { Task } from "../models/taskModel.js"

import {
  getTasks,
  getTask,
  createTask,
  updateTask,
  deleteTask,
} from "../controllers/tasksController.js"

const router = express.Router()

const createLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many tasks created, please try again later",
})

// Load the task straight from MongoDB for the ownership check.
// Accepts either the mongo _id or the smart contract id (contractId).
const taskOwnershipCheck = ownershipMiddleware(async req => {
  const { id } = req.params

  if (/^\d+$/.test(id)) {
    return Task.findOne({ contractId: id }).lean()
  }

  try {
    return await Task.findById(id).lean()
  } catch {
    return null
  }
})

router.get("/", getTasks)
router.get("/:id", getTask)

router.post("/", authMiddleware, createTask)

router.put(
  "/:id",
  authMiddleware,
  taskOwnershipCheck,
  updateTask,
)

router.delete(
  "/:id",
  authMiddleware,
  taskOwnershipCheck,
  deleteTask,
)

export default router
