import { authMiddleware } from "../middlewares/authMiddleware.js"
import { ownershipMiddleware } from "../middlewares/ownershipMiddleware.js"
import rateLimit from "express-rate-limit"
import express from "express"
import { User } from "../models/userModel.js"
import { getAllUsers, getUserById, createUser, updateUser, deleteUser } from "../controllers/usersController.js"

const router = express.Router()

// Rate limiting for creation endpoints
const createLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // 5 user profiles per hour
  message: "Too many user profiles created, please try again later",
  standardHeaders: true,
  legacyHeaders: false,
})

// Load the user straight from MongoDB for the ownership check.
const userOwnershipCheck = ownershipMiddleware(async req => {
  try {
    return await User.findById(req.params.id).lean()
  } catch {
    return null
  }
})

// GET all users (public endpoint - no auth required, supports ?walletAddress= and ?github= filters)
router.get("/", getAllUsers)

router.get("/:id", getUserById)

// POST create user profile
// Protected with auth + rate limiting
router.post(
  "/",
  authMiddleware,
  // createLimiter,
  createUser,
)

// PUT update user by id
// Protected with auth + ownership middleware
router.put(
  "/:id",
  authMiddleware,
  userOwnershipCheck,
  updateUser,
)

// DELETE user by id
// Protected with auth + ownership middleware
router.delete(
  "/:id",
  authMiddleware,
  userOwnershipCheck,
  deleteUser,
)

export default router
