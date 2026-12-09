import logger from "../config/logger.js";
import wsUserMap from "../models/wsUserMap.js";
import { authenticateSocket } from "./socketAuth.js";
import { broadcastToWorkspace, joinWorkspace, leaveWorkspace, removeSocketFromWorkspaces } from "../socket/workspace.js";

function send(socket, message) {
  if (socket.readyState === 1) socket.send(JSON.stringify(message));
}

export function handleSocketConnection(socket, request) {
  let identity;
  try {
    identity = authenticateSocket(request);
  } catch (error) {
    socket.close(1008, error.message);
    return;
  }

  socket.userId = identity.userId;
  socket.workspaceIds = new Set();
  wsUserMap.set(socket.userId, socket);
  send(socket, { type: "connected", userId: socket.userId });

  socket.on("message", async rawMessage => {
    let message;
    try {
      message = JSON.parse(rawMessage.toString());
    } catch {
      send(socket, { type: "error", message: "Send a valid JSON message." });
      return;
    }

    if (message.type === "join-workspace") {
      try {
        const joined = await joinWorkspace(socket, message.workspaceId);
        send(socket, joined
          ? { type: "workspace-joined", workspaceId: String(message.workspaceId) }
          : { type: "error", message: "You do not have access to that workspace." });
      } catch (error) {
        logger.error("Socket workspace join failed", { message: error.message });
        send(socket, { type: "error", message: "Could not join that workspace." });
      }
      return;
    }

    if (message.type === "leave-workspace") {
      leaveWorkspace(socket, message.workspaceId);
      send(socket, { type: "workspace-left", workspaceId: String(message.workspaceId || "") });
      return;
    }

    if (message.type === "workspace-message") {
      const workspaceId = String(message.workspaceId || "");
      const text = typeof message.text === "string" ? message.text.trim() : "";
      if (!socket.workspaceIds.has(workspaceId) || !text || text.length > 2000) {
        send(socket, { type: "error", message: "Join a workspace and send a message up to 2,000 characters." });
        return;
      }
      broadcastToWorkspace(workspaceId, {
        type: "workspace-message",
        workspaceId,
        senderId: socket.userId,
        text,
        timestamp: new Date().toISOString(),
      }, socket);
      send(socket, { type: "message-sent", workspaceId });
      return;
    }

    send(socket, { type: "error", message: "Unknown socket event." });
  });

  socket.on("close", () => {
    removeSocketFromWorkspaces(socket);
    if (wsUserMap.get(socket.userId) === socket) wsUserMap.delete(socket.userId);
  });
  socket.on("error", error => logger.error("WebSocket error", { message: error.message }));
}

export default handleSocketConnection;
