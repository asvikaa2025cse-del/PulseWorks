import jwt from "jsonwebtoken";

function requireLogin(req, res, next) {
  const authorization = req.headers.authorization;

  if (!authorization || !authorization.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Please log in first." });
  }

  const token = authorization.slice("Bearer ".length);

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch {
    return res.status(401).json({
      message: "Login token is invalid or expired."
    });
  }
}

export default requireLogin;