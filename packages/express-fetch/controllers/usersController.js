/**
 * Users controller - direct MongoDB access via mongoose.
 */

import { User } from "../models/userModel.js";
import { createUserSchema } from "../models/users.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Shape a mongo document into the API response format (_id -> id). */
function toUserResponse(doc) {
  const raw = doc.toObject ? doc.toObject() : doc;
  const { _id, __v, ...rest } = raw;
  return { ...rest, id: _id.toString(), _id: _id.toString() };
}

// GET /api/users - public list, optional filters via query string
// (e.g. ?walletAddress=0x... or ?github=https://github.com/...)
export const getAllUsers = async (req, res) => {
  try {
    const filter = {};

    if (req.query.walletAddress) {
      filter.walletAddress = String(req.query.walletAddress).toLowerCase();
    }
    if (req.query.github) {
      filter.github = String(req.query.github);
    }

    const users = await User.find(filter).lean();
    res.json(users.map(toUserResponse));
  } catch (err) {
    console.error("[getAllUsers]", err);
    res.status(500).json({ error: "Failed to fetch users" });
  }
};

// GET /api/users/:id
export const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ error: "User ID is required" });
    }

    const user = await User.findById(id).lean();

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json(toUserResponse(user));
  } catch (err) {
    // CastError means the id is not a valid ObjectId
    if (err.name === "CastError") {
      return res.status(400).json({ error: "Invalid user ID format" });
    }
    console.error("[getUserById]", err);
    res.status(500).json({ error: "Failed to fetch user" });
  }
};

// POST /api/users - protected (auth middleware runs before this)
export const createUser = async (req, res) => {
  try {
    const { error, value } = createUserSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const walletAddress = value.walletAddress.toLowerCase();

    const existing = await User.findOne({ walletAddress }).lean();
    if (existing) {
      return res.status(409).json({ error: "A profile already exists for this wallet address" });
    }

    // Owner is derived from the profile's own wallet address, never from the client body
    const user = await User.create({ ...value, walletAddress, owner: walletAddress });

    res.status(201).json(toUserResponse(user));
  } catch (err) {
    console.error("[createUser]", err);
    res.status(500).json({ error: "Failed to create user" });
  }
};

// PUT /api/users/:id - protected (auth + ownership middleware runs before this)
export const updateUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ error: "User ID is required" });
    }

    // Never allow the client to change owner or walletAddress
    const { owner: _owner, walletAddress: _wallet, ...updateData } = req.body;

    // Light validation when a partial update is sent
    if (updateData.email !== undefined && !EMAIL_RE.test(updateData.email)) {
      return res.status(400).json({ error: "Invalid email" });
    }

    const user = await User.findByIdAndUpdate(id, updateData, { new: true, runValidators: true }).lean();

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json(toUserResponse(user));
  } catch (err) {
    if (err.name === "CastError") {
      return res.status(400).json({ error: "Invalid user ID format" });
    }
    console.error("[updateUser]", err);
    res.status(500).json({ error: "Failed to update user" });
  }
};

// DELETE /api/users/:id - protected (auth + ownership middleware runs before this)
export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ error: "User ID is required" });
    }

    const user = await User.findByIdAndDelete(id).lean();

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json({ message: "User deleted", id });
  } catch (err) {
    if (err.name === "CastError") {
      return res.status(400).json({ error: "Invalid user ID format" });
    }
    console.error("[deleteUser]", err);
    res.status(500).json({ error: "Failed to delete user" });
  }
};
