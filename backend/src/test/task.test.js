import express from "express";
import mongoose from "mongoose";
import { describe, expect, it } from "@jest/globals";
import Task from "../models/task.js";
import tasksRouter from "../routes/users.js";
import requireAuth from "../middleware/auth.js";

describe("tasks router", () => {
  it("is an Express router with the task endpoints", () => {
    const app = express();
    app.use(express.json(), requireAuth, tasksRouter);

    expect(typeof app.handle).toBe("function");
    expect(typeof tasksRouter).toBe("function");

    const routes = tasksRouter.stack
      .filter(layer => layer.route)
      .map(layer => ({
        path: layer.route.path,
        methods: Object.keys(layer.route.methods).filter(method => layer.route.methods[method]),
      }));

    expect(routes).toEqual([
      { path: "/tasks", methods: ["get"] },
      { path: "/tasks", methods: ["post"] },
      { path: "/tasks/:id", methods: ["patch"] },
      { path: "/tasks/:id", methods: ["delete"] },
    ]);
  });

  it("uses authentication middleware before task routes", () => {
    expect(tasksRouter.stack[0].handle).toBe(requireAuth);
  });

  it("recognizes valid MongoDB task IDs", () => {
    expect(mongoose.isValidObjectId(new mongoose.Types.ObjectId().toString())).toBe(true);
    expect(mongoose.isValidObjectId("not-an-object-id")).toBe(false);
  });

  it("throws a validation error when a task has no title", async () => {
    const task = new Task({ owner: new mongoose.Types.ObjectId() });

    await expect(task.validate()).rejects.toMatchObject({
      name: "ValidationError",
      errors: {
        title: expect.objectContaining({ kind: "required" }),
      },
    });
  });
});
