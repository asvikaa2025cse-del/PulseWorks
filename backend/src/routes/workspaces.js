import express from "express";
import mongoose from "mongoose";
import Workspace from "../models/workspace.js";
import User from "../models/user.js";
import requireLogin from "../middleware/auth.js";

const router = express.Router();
router.use(requireLogin);

async function getMembership(userId) {
  return Workspace.findOne({
    $or: [{ owner: userId }, { members: userId }],
  }).populate("owner", "name email").populate("members", "name email");
}

router.get("/mine", async (req, res) => {
  try {
    res.json({ workspace: await getMembership(req.userId) });
  } catch {
    res.status(500).json({ message: "Could not load your workspace." });
  }
});

router.post("/", async (req, res) => {
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  if (!name || name.length > 100) {
    return res.status(400).json({ message: "Enter a workspace name (up to 100 characters)." });
  }
  try {
    if (await getMembership(req.userId)) {
      return res.status(409).json({ message: "You already belong to a workspace." });
    }
    const workspace = await Workspace.create({
      name,
      owner: req.userId,
      members: [req.userId],
    });
    await workspace.populate("owner", "name email");
    await workspace.populate("members", "name email");
    res.status(201).json({ message: "Workspace created.", workspace });
  } catch {
    res.status(400).json({ message: "Could not create the workspace. Please try again." });
  }
});

router.post("/:workspaceId/members", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.workspaceId)) {
    return res.status(400).json({ message: "Workspace ID is not valid." });
  }
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!email) return res.status(400).json({ message: "Enter the account email to add." });
  try {
    const workspace = await Workspace.findById(req.params.workspaceId);
    if (!workspace) return res.status(404).json({ message: "Workspace not found." });
    if (String(workspace.owner) !== String(req.userId)) {
      return res.status(403).json({ message: "Only the workspace owner can manage members." });
    }
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: "No account uses that email. Ask them to sign up first." });
    if (String(user._id) === String(workspace.owner)) {
      return res.status(409).json({ message: "That user already owns this workspace." });
    }
    if (workspace.members.some(memberId => String(memberId) === String(user._id))) {
      return res.status(409).json({ message: "That user is already in this workspace." });
    }
    const currentWorkspace = await Workspace.findOne({
      $or: [{ owner: user._id }, { members: user._id }],
    });
    if (currentWorkspace) {
      return res.status(409).json({ message: "That account already belongs to another workspace." });
    }
    workspace.members.push(user._id);
    await workspace.save();
    const updated = await getMembership(req.userId);
    res.status(200).json({ message: "Member added.", workspace: updated });
  } catch {
    res.status(500).json({ message: "Could not add that member." });
  }
});

router.delete("/:workspaceId/members/:memberId", async (req, res) => {
  if (![req.params.workspaceId, req.params.memberId].every(mongoose.isValidObjectId)) {
    return res.status(400).json({ message: "Workspace or member ID is not valid." });
  }
  try {
    const workspace = await Workspace.findById(req.params.workspaceId);
    if (!workspace) return res.status(404).json({ message: "Workspace not found." });
    if (String(workspace.owner) !== String(req.userId)) {
      return res.status(403).json({ message: "Only the workspace owner can manage members." });
    }
    if (String(workspace.owner) === req.params.memberId) {
      return res.status(400).json({ message: "The owner cannot be removed from their workspace." });
    }
    workspace.members = workspace.members.filter(id => String(id) !== req.params.memberId);
    await workspace.save();
    res.json({ message: "Member removed.", workspace: await getMembership(req.userId) });
  } catch {
    res.status(500).json({ message: "Could not remove that member." });
  }
});

export default router;
