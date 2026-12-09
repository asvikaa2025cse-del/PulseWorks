import test from "node:test";
import assert from "node:assert/strict";
import wsUserMap from "../src/models/wsUserMap.js";

test("wsUserMap stores and retrieves a socket by user ID", () => {
  const socket = { readyState: 1 };
  wsUserMap.set("user-123", socket);

  assert.equal(wsUserMap.get("user-123"), socket);

  wsUserMap.delete("user-123");
});

test("wsUserMap removes a disconnected user's socket", () => {
  wsUserMap.set("user-456", { readyState: 1 });
  wsUserMap.delete("user-456");

  assert.equal(wsUserMap.has("user-456"), false);
});