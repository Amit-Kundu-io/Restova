import test from "node:test";
import assert from "node:assert/strict";
import {
  taskEvents,
  newTaskEvents,
} from "../src/staff/notifications/events.js";

test("floor events distinguish pending orders, updates, payments, water and public calls", () => {
  const snapshot = {
    tables: [{ id: "t1", name: "Table 02" }],
    firstOrders: [
      {
        id: "first",
        tableId: "t1",
        quote: { items: [{ quantity: 2, name: "Rice" }] },
      },
    ],
    orders: [
      { id: "order", tableName: "Table 02", status: "READY", items: [] },
    ],
    requests: [
      {
        id: "pay",
        type: "REQUEST_BILL",
        status: "OPEN",
        tableName: "Table 02",
      },
      { id: "water", type: "WATER_BOTTLE", tableName: "Table 02" },
      { id: "done", type: "CALL_WAITER", status: "RESOLVED" },
    ],
    tableCalls: [{ id: "call", tableId: "t1" }],
  };
  const events = taskEvents(snapshot);
  assert.deepEqual(
    events.map((e) => e.key),
    [
      "first:first",
      "order:order:READY",
      "request:pay",
      "request:water",
      "call:call",
    ],
  );
  assert.equal(events[0].detail, "2 × Rice");
  assert.equal(events.at(-1).table, "Table 02");
  assert.deepEqual(taskEvents(snapshot), events);
});

test("kitchen receives order tasks only and status changes have distinct keys", () => {
  assert.equal(
    taskEvents([{ id: "x", status: "PLACED", items: [] }], true)[0].key,
    "order:x:PLACED",
  );
  assert.equal(
    taskEvents([{ id: "x", status: "PREPARING", items: [] }], true)[0].key,
    "order:x:PREPARING",
  );
  assert.deepEqual(taskEvents(null), []);
});

test("notification arrivals are deduplicated and remembered across snapshots", () => {
  const seen = new Set();
  const first = [{ key: "first:a" }, { key: "call:b" }];
  assert.deepEqual(newTaskEvents(first, seen), first);
  assert.deepEqual(newTaskEvents(first, seen), []);
  assert.deepEqual(
    newTaskEvents([{ key: "call:b" }, { key: "order:c:READY" }], seen),
    [{ key: "order:c:READY" }],
  );
});

test("long sessions evict only unseen-in-current-snapshot historical keys", () => {
  const seen = new Set(["old1", "old2", "active"]);
  assert.deepEqual(
    newTaskEvents([{ key: "active" }, { key: "new" }], seen, 2),
    [{ key: "new" }],
  );
  assert.deepEqual([...seen], ["active", "new"]);
  assert.deepEqual(
    newTaskEvents([{ key: "active" }, { key: "new" }], seen, 2),
    [],
  );
});
