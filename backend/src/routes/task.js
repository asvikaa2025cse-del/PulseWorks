import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";

import taskRouter from "./routes/tasks.js";
import userRouter from "./routes/users.js";
import authRouter from "./routes/auth.js";

import { requireAuth } from "./middleware/auth.js";

const app = express();

// Middlewares
app.use(express.json());

app.use(
    cors({
        origin: process.env.FRONTEND_URL || "http://localhost:5173",
        credentials: true,
    })
);

// Request Logger
app.use((req, res, next) => {
    console.log("Received Request:", req.method, req.path);
    next();
});

// Health Check
app.get("/api/health", (req, res) => {
    res.json({
        application: "PulseWorks AI",
        status: "running",
    });
});

// Home Route
app.get("/", (req, res) => {
    res.json({
        Name: "Arun",
    });
});

// Public Routes
app.use("/api/auth", authRouter);

// Protected Routes
app.use("/api/tasks", requireAuth, taskRouter);
app.use("/api/users", requireAuth, userRouter);

// MongoDB Connection
mongoose
    .connect(process.env.MONGO_URI || "mongodb://localhost:27017/Pulseworksai")
    .then(() => {
        console.log("MongoDB connected");

        app.listen(1000, () => {
            console.log("API running at http://localhost:1000");
        });
    })
    .catch((error) => {
        console.error("Could not start the application:", error.message);
        process.exit(1);
    });