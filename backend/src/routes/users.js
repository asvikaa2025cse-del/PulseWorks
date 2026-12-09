import express from "express";
import mongoose from "mongoose";
import Task from "../models/task.js";
import Workspace from "../models/workspace.js";
import requireLogin from "../middleware/auth.js";

const router = express.Router();

// Require a login token for every route in this file.
router.use(requireLogin);

async function workspaceFor(userId) {
  return Workspace.findOne({ $or: [{ owner: userId }, { members: userId }] });
}

// Get the logged-in user's tasks.
router.get("/tasks", async (req, res) => {
  try {
    const workspace = await workspaceFor(req.userId);
    const tasks = workspace
      ? await Task.find({ $or: [{ workspaceId: workspace._id }, { owner: req.userId, workspaceId: null }] }).sort({ createdAt: -1 })
      : await Task.find({ owner: req.userId }).sort({ createdAt: -1 });
    res.json({ tasks });
  } catch {
    res.status(500).json({ message: "Could not load tasks." });
  }
});

// Create a task for the logged-in user.
router.post("/tasks", async (req, res) => {
  try {
    const { title, description, status, priority, dueDate } = req.body;

    const workspace = await workspaceFor(req.userId);
    if (!workspace) return res.status(409).json({ message: "Create or join a workspace before adding tasks." });

    const task = await Task.create({
      title,
      description,
      status,
      priority,
      dueDate: dueDate || null,
      owner: req.userId,
      workspaceId: workspace._id
    });

    res.status(201).json({ message: "Task created.", task });
  } catch {
    res.status(400).json({
      message: "Could not create task. Check the task fields."
    });
  }
});

// Update a task owned by the logged-in user.
router.patch("/tasks/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Task ID is not valid." });
    }

    const allowedFields = ["title", "description", "status", "priority", "dueDate"];
    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const workspace = await workspaceFor(req.userId);
    const taskAccess = workspace
      ? [{ workspaceId: workspace._id }, { owner: req.userId, workspaceId: null }]
      : [{ owner: req.userId }];
    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, $or: taskAccess },
      updates,
      { new: true, runValidators: true }
    );

    if (!task) {
      return res.status(404).json({ message: "Task not found." });
    }

    res.json({ message: "Task updated.", task });
  } catch {
    res.status(400).json({
      message: "Could not update task. Check the fields."
    });
  }
});

// Delete a task owned by the logged-in user.
router.delete("/tasks/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Task ID is not valid." });
    }

    const workspace = await workspaceFor(req.userId);
    const taskAccess = workspace
      ? [{ workspaceId: workspace._id }, { owner: req.userId, workspaceId: null }]
      : [{ owner: req.userId }];
    const task = await Task.findOneAndDelete({
      _id: req.params.id,
      $or: taskAccess
    });

    if (!task) {
      return res.status(404).json({ message: "Task not found." });
    }

    res.json({ message: "Task deleted." });
  } catch {
    res.status(500).json({ message: "Could not delete task." });
  }
});

export default router;
