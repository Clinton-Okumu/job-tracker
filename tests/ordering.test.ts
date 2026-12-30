import test from "node:test";
import assert from "node:assert/strict";
import {
  ORDER_GAP,
  applyMoveToColumns,
  clampIndex,
  pickJobApplicationUpdates,
  slugify,
  sortByOrder,
} from "../lib/ordering";
import type { Column, JobApplication } from "../lib/models/models.types";

function job(id: string, order: number, columnId = "col-a"): JobApplication {
  return {
    _id: id,
    company: `Company ${id}`,
    position: "Engineer",
    status: "applied",
    order,
    columnId,
  };
}

function columns(): Column[] {
  return [
    {
      _id: "col-a",
      name: "Wish List",
      order: 0,
      jobApplications: [job("a1", 0), job("a2", 1), job("a3", 2)],
    },
    {
      _id: "col-b",
      name: "Applied",
      order: 1,
      jobApplications: [job("b1", 0, "col-b"), job("b2", 3, "col-b")],
    },
  ];
}

test("sortByOrder sorts without mutating input", () => {
  const input = [job("a", 200), job("b", 0), job("c", 100)];
  const sorted = sortByOrder(input);
  assert.deepEqual(sorted.map((j) => j._id), ["b", "c", "a"]);
  assert.deepEqual(input.map((j) => j._id), ["a", "b", "c"]);
});

test("clampIndex handles bounds and invalid values", () => {
  assert.equal(clampIndex(-5, 3), 0);
  assert.equal(clampIndex(10, 3), 3);
  assert.equal(clampIndex(1.9, 3), 1);
  assert.equal(clampIndex(Number.NaN, 3), 0);
});

test("slugify produces column status values", () => {
  assert.equal(slugify("Wish List"), "wish-list");
  assert.equal(slugify("  Offer  "), "offer");
});

test("same-column reorder normalizes legacy unit-gap orders", () => {
  const result = applyMoveToColumns(columns(), "a1", "col-a", 2);
  const colA = result.find((c) => c._id === "col-a")!;
  assert.deepEqual(colA.jobApplications.map((j) => j._id), [
    "a2",
    "a3",
    "a1",
  ]);
  assert.deepEqual(
    colA.jobApplications.map((j) => j.order),
    [0, ORDER_GAP, 2 * ORDER_GAP]
  );
});

test("cross-column move inserts at index and updates orders", () => {
  const result = applyMoveToColumns(columns(), "a2", "col-b", 1);
  const colA = result.find((c) => c._id === "col-a")!;
  const colB = result.find((c) => c._id === "col-b")!;
  assert.deepEqual(colA.jobApplications.map((j) => j._id), ["a1", "a3"]);
  assert.deepEqual(colB.jobApplications.map((j) => j._id), [
    "b1",
    "a2",
    "b2",
  ]);
  assert.deepEqual(colB.jobApplications.map((j) => j.order), [0, 100, 200]);
  assert.equal(
    colB.jobApplications.find((j) => j._id === "a2")?.columnId,
    "col-b"
  );
});

test("applyMoveToColumns ignores unknown job ids", () => {
  const result = applyMoveToColumns(columns(), "missing", "col-b", 0);
  assert.deepEqual(result[1].jobApplications.map((j) => j._id), [
    "b1",
    "b2",
  ]);
});

test("pickJobApplicationUpdates strips protected fields", () => {
  const picked = pickJobApplicationUpdates({
    company: "Acme",
    position: "Dev",
    tags: ["react", 42, "remote"],
    userId: "attacker",
    boardId: "other-board",
    columnId: "other-column",
    status: "offer",
    order: 0,
    _id: "hacked",
    createdAt: new Date(),
    salary: 123 as unknown as string,
    notes: "hello",
  });

  assert.deepEqual(picked, {
    company: "Acme",
    position: "Dev",
    tags: ["react", "remote"],
    notes: "hello",
  });
});
