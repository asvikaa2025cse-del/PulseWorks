import express from "express";
import mongoose from "mongoose";
import { afterEach, describe, expect, it, jest } from "@jest/globals";
import Task from "../models/task.js";
import tasksRouter from "../routes/users.js";
import requireAuth from "../middleware/auth.js";
import Workspace from "../models/workspace.js";

const originalFind = Task.find;
const originalCreate = Task.create;
const originalFindOneAndUpdate = Task.findOneAndUpdate;
const originalFindOneAndDelete = Task.findOneAndDelete;
const originalWorkspaceFindOne = Workspace.findOne;

afterEach(() => {
  Task.find = originalFind;
  Task.create = originalCreate;
  Task.findOneAndUpdate = originalFindOneAndUpdate;
  Task.findOneAndDelete = originalFindOneAndDelete;
  Workspace.findOne = originalWorkspaceFindOne;
});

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

  it("rejects a title that is shorter than three characters", async () => {
    const task = new Task({ title: "ab", owner: new mongoose.Types.ObjectId() });
    await expect(task.validate()).rejects.toMatchObject({
      name: "ValidationError",
      errors: { title: expect.objectContaining({ kind: "minlength" }) },
    });
  });

  it("rejects an unsupported task status", async () => {
    const task = new Task({ title: "Valid task", status: "Blocked", owner: new mongoose.Types.ObjectId() });
    await expect(task.validate()).rejects.toMatchObject({
      name: "ValidationError",
      errors: { status: expect.objectContaining({ kind: "enum" }) },
    });
  });

  it("returns a bad request when creating a task without a title", async () => {
    Workspace.findOne = jest.fn().mockResolvedValue({ _id: new mongoose.Types.ObjectId() });
    const create = jest.fn().mockRejectedValue(new mongoose.Error.ValidationError());
    Task.create = create;

    const response = await request("POST", "/tasks", {});

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/Could not create task/);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ title: undefined }));
  });

  it("rejects an invalid task ID before querying MongoDB", async () => {
    const findOneAndUpdate = jest.fn();
    Task.findOneAndUpdate = findOneAndUpdate;

    const response = await request("PATCH", "/tasks/:id", { title: "Changed" }, "not-an-object-id");

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Task ID is not valid.");
    expect(findOneAndUpdate).not.toHaveBeenCalled();
  });

  it("returns not found when updating a task the user does not own", async () => {
    Workspace.findOne = jest.fn().mockResolvedValue(null);
    Task.findOneAndUpdate = jest.fn().mockResolvedValue(null);

    const response = await request("PATCH", "/tasks/:id", { title: "Changed" }, new mongoose.Types.ObjectId().toString());

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Task not found.");
  });

  async function request(method, path, body, id) {
    const routeLayer = tasksRouter.stack.find(layer =>
      layer.route?.path === path && layer.route.methods[method.toLowerCase()]
    );
    if (!routeLayer) throw new Error(`Route not found: ${method} ${path}`);

    const routeStack = routeLayer.route.stack;
    const handler = routeStack[routeStack.length - 1].handle;
    const req = {
      body,
      params: path.includes(":id") ? { id } : {},
      userId: new mongoose.Types.ObjectId().toString(),
    };
    const response = {
      statusCode: 200,
      body: null,
      status(code) { this.statusCode = code; return this; },
      json(value) { this.body = value; return this; },
    };
    await handler(req, response);
    return { status: response.statusCode, body: response.body };
  }
});
