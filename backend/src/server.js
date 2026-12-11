// backend/src/server.js
import "dotenv/config";
import { createServer } from "node:http";
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import logger from "./config/logger.js";
import authRoutes from "./routes/auth.js";
import taskRoutes from "./routes/users.js";
import aiRoutes from "./routes/ai.js";
import workspaceRoutes from "./routes/workspaces.js";
import { attachWebSocketServer } from "./sockets/socket.js";

const app = express();
const port = process.env.PORT || 3000;
const allowedFrontendOrigins = new Set(
  (process.env.FRONTEND_URL || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
);

app.use(cors({
  origin(origin, callback) {
    const isPulseWorksVercelDeployment =
      origin && /^https:\/\/pulseworks-backend(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(origin);

    if (!origin || allowedFrontendOrigins.has(origin) || isPulseWorksVercelDeployment) {
      return callback(null, true);
    }

    return callback(new Error(`Origin ${origin} is not allowed by CORS.`));
  }
}));
app.use(express.json());
app.use((req, _res, next) => {
  logger.info("HTTP request", { method: req.method, path: req.path });
  next();
});

app.use("/api", (_req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      message: "The database is offline. Reconnect to a network that can reach MongoDB Atlas, then try again.",
    });
  }
  next();
});

app.get("/", (_req, res) => {
  res.json({ message: "PulseWorks API is running." });
});

app.use("/api/auth", authRoutes);
app.use("/api", taskRoutes);
app.use("/api", aiRoutes);
app.use("/api/workspaces", workspaceRoutes);

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error("JWT_SECRET must be set to a private random value with at least 32 characters.");
  process.exit(1);
}
if (!process.env.MONGODB_URI) {
  console.error("MONGODB_URI is not set. Copy .env.example to .env and add your Atlas connection string.");
  process.exit(1);
}

const server = createServer(app);
attachWebSocketServer(server);

server.listen(port, () => {
  logger.info(`API server running at http://localhost:${port}`);
  console.log(`API server running at http://localhost:${port}`);
});

async function connectDatabase() {
  while (mongoose.connection.readyState !== 1) {
    try {
      await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
      logger.info("Connected to MongoDB.");
      console.log("Connected to MongoDB.");
    } catch (error) {
      logger.error("MongoDB unavailable", { message: error.message });
      console.error(`MongoDB unavailable: ${error.message}`);
      console.log("The API remains available and will retry the database connection in 10 seconds.");
      await new Promise(resolve => setTimeout(resolve, 10_000));
    }
  }
}

connectDatabase();
