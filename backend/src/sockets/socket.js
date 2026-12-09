import { WebSocketServer } from "ws";
import { handleSocketConnection } from "./socketHandler.js";

export function attachWebSocketServer(server) {
  const webSocketServer = new WebSocketServer({ server, path: "/ws" });
  webSocketServer.on("connection", handleSocketConnection);
  return webSocketServer;
}
