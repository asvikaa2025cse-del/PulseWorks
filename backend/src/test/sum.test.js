import test from "node:test";
import assert from "node:assert/strict";
import { sum } from "../sum.js";

test("sum adds two positive numbers", () => {
  assert.equal(sum(2, 3), 5);
});

test("sum supports negative numbers", () => {
  assert.equal(sum(-4, 6), 2);
});

test("sum supports decimal numbers", () => {
  assert.equal(sum(1.25, 2.5), 3.75);
});
