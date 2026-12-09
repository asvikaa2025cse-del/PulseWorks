import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import requireLogin from "../middleware/auth.js";

const secret = "test-secret-with-at-least-32-characters-long";
process.env.JWT_SECRET = secret;

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("requireLogin rejects a request without a bearer token", () => {
  const req = { headers: {} };
  const res = createResponse();
  let nextCalled = false;

  requireLogin(req, res, () => { nextCalled = true; });

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.message, "Please log in first.");
  assert.equal(nextCalled, false);
});

test("requireLogin rejects an invalid token", () => {
  const req = { headers: { authorization: "Bearer invalid-token" } };
  const res = createResponse();
  let nextCalled = false;

  requireLogin(req, res, () => { nextCalled = true; });

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.message, "Login token is invalid or expired.");
  assert.equal(nextCalled, false);
});

test("requireLogin sets the user ID for a valid token", () => {
  const token = jwt.sign({ userId: "user-123" }, secret, { expiresIn: "1m" });
  const req = { headers: { authorization: `Bearer ${token}` } };
  const res = createResponse();
  let nextCalled = false;

  requireLogin(req, res, () => { nextCalled = true; });

  assert.equal(req.userId, "user-123");
  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, 200);
});
