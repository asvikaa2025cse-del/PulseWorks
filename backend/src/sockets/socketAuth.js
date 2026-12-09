import jwt from "jsonwebtoken";

export function authenticateSocket(request) {
  const authorization = request.headers?.authorization || "";
  const query = new URL(request.url || "/", "http://localhost").searchParams;
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : query.get("token");

  if (!token) throw new Error("Login token required.");
  if (!process.env.JWT_SECRET) throw new Error("Socket authentication is not configured.");

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!payload.userId) throw new Error("Token does not contain a user ID.");
    return { userId: String(payload.userId) };
  } catch {
    throw new Error("Login token is invalid or expired.");
  }
}
