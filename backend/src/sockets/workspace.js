import mongoose from "mongoose";
import Workspace from "../models/workspace.js";

const workspaceSockets = new Map();

export async function canAccessWorkspace(workspaceId, userId) {
  if (!mongoose.isValidObjectId(workspaceId)) return null;
  return Workspace.findOne({
    _id: workspaceId,
    $or: [{ owner: userId }, { members: userId }],
  }).select("_id name").lean();
}

export async function joinWorkspace(socket, workspaceId) {
  const workspace = await canAccessWorkspace(workspaceId, socket.userId);
  if (!workspace) return false;

  const id = String(workspace._id);
  if (!workspaceSockets.has(id)) workspaceSockets.set(id, new Set());
  workspaceSockets.get(id).add(socket);
  socket.workspaceIds.add(id);
  return true;
}

export function leaveWorkspace(socket, workspaceId) {
  const id = String(workspaceId);
  workspaceSockets.get(id)?.delete(socket);
  if (workspaceSockets.get(id)?.size === 0) workspaceSockets.delete(id);
  socket.workspaceIds.delete(id);
}

export function removeSocketFromWorkspaces(socket) {
  for (const workspaceId of socket.workspaceIds || []) leaveWorkspace(socket, workspaceId);
}

export function broadcastToWorkspace(workspaceId, event, sender = null) {
  const sockets = workspaceSockets.get(String(workspaceId));
  if (!sockets) return;
  const message = JSON.stringify(event);
  for (const socket of sockets) {
    if (socket !== sender && socket.readyState === 1) socket.send(message);
  }
}
