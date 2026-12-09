import test from "node:test";
import assert from "node:assert/strict";
import { WebSocketServer } from "ws";
import { WebSocket } from "ws";
import { createServer } from "node:http";

test("WebSocket server accepts a connection", async () => {
  const httpServer = createServer();
  const wsServer = new WebSocketServer({ server: httpServer, path: "/ws" });

  await new Promise(resolve => httpServer.listen(0, "127.0.0.1", resolve));
  const { port } = httpServer.address();

  const client = new WebSocket(`ws://127.0.0.1:${port}/ws`);

  try {
    await new Promise((resolve, reject) => {
      client.once("open", resolve);
      client.once("error", reject);
    });

    assert.equal(client.readyState, WebSocket.OPEN);
  } finally {
    client.close();
    wsServer.close();
    await new Promise(resolve => httpServer.close(resolve));
  }
});