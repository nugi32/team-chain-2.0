/**
 * Tasks controller - direct MongoDB access via mongoose.
 */

import { Task } from "../models/taskModel.js";
import { createTaskSchema } from "../models/tasks.js";

/** Shape a mongo document into the API response format (_id -> id). */
function toTaskResponse(doc) {
  const raw = doc.toObject ? doc.toObject() : doc;
  const { _id, __v, ...rest } = raw;
  return { ...rest, id: rest.id ?? _id.toString(), _id: _id.toString() };
}

/** Look up a task by its smart contract id first, then by mongo _id. */
async function findTaskById(id) {
  if (/^\d+$/.test(id)) {
    const byContractId = await Task.findOne({ contractId: id }).lean();
    if (byContractId) return byContractId;
  }
  try {
    return await Task.findById(id).lean();
  } catch {
    return null;
  }
}

// GET /api/tasks - public list
export const getTasks = async (_req, res) => {
  try {
    const tasks = await Task.find().lean();
    res.json(tasks.map(toTaskResponse));
  } catch (err) {
    console.error("[getTasks]", err);
    res.status(500).json({ message: "Failed to fetch tasks" });
  }
};

// GET /api/tasks/:id
export const getTask = async (req, res) => {
  try {
    const { id } = req.params;
    const task = await findTaskById(id);

    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }

    res.json(toTaskResponse(task));
  } catch (err) {
    console.error("[getTask]", err);
    res.status(500).json({ message: "Failed to fetch task" });
  }
};

// POST /api/tasks - protected (auth middleware runs before this)
export const createTask = async (req, res) => {
  try {
    const { error, value } = createTaskSchema.validate(req.body, { stripUnknown: true });
    if (error) {
      return res.status(400).json({
        message: error.details[0].message,
        details: error.details,
      });
    }

    // Stake is 10% of the reward
    const rewardAmount = parseFloat(value.reward) || 0;
    const stakeAmount = (rewardAmount * 0.1).toFixed(6);

    const duplicate = await Task.findOne({ contractId: value.contractId }).lean();
    if (duplicate) {
      return res.status(409).json({ message: "A task with this contractId already exists" });
    }

    const task = await Task.create({
      ...value,
      id: value.contractId,
      stakeRequired: stakeAmount.toString(),
      reward: rewardAmount.toString(),
      owner: req.user.address.toLowerCase(),
      roles: Array.isArray(value.roles) ? value.roles : [],
      skills: Array.isArray(value.skills) ? value.skills : [],
      badges: Array.isArray(value.badges) ? value.badges : [],
      milestones: Array.isArray(value.milestones) ? value.milestones : null,
    });

    res.status(201).json(toTaskResponse(task));
  } catch (err) {
    console.error("[createTask]", err);
    res.status(500).json({ message: "Failed to create task" });
  }
};

// PUT /api/tasks/:id - protected (auth + ownership middleware runs before this)
export const updateTask = async (req, res) => {
  try {
    const { id } = req.params;
    const task = await findTaskById(id);

    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }

    // Never allow the client to change owner or contractId
    const { owner: _owner, contractId: _cid, ...updateData } = req.body;

    const updated = await Task.findByIdAndUpdate(task._id, updateData, {
      new: true,
      runValidators: true,
    }).lean();

    res.json(toTaskResponse(updated));
  } catch (err) {
    console.error("[updateTask]", err);
    res.status(500).json({ message: "Failed to update task" });
  }
};

// DELETE /api/tasks/:id - protected (auth + ownership middleware runs before this)
export const deleteTask = async (req, res) => {
  try {
    const { id } = req.params;
    const task = await findTaskById(id);

    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }

    await Task.findByIdAndDelete(task._id);

    res.json({ message: "Task deleted", id });
  } catch (err) {
    console.error("[deleteTask]", err);
    res.status(500).json({ message: "Failed to delete task" });
  }
};
