// Convert the authenticated floor/kitchen snapshot into task notifications.
// Stable IDs make WebSocket-triggered refetches and polling idempotent.
const requests = {
  CALL_WAITER: ["Waiter requested", "waiter"],
  WATER_BOTTLE: ["Water requested", "water"],
  REQUEST_BILL: ["Payment requested", "payment"],
};
const orderStatuses = {
  PENDING: "Order awaiting approval",
  PLACED: "New order",
  PREPARING: "Order in preparation",
  READY: "Order ready to serve",
  SERVED: "Order served",
  CANCELLED: "Order cancelled",
};

export function taskEvents(snapshot, kitchen = false) {
  if (!snapshot) return [];
  const result = [];
  const add = (key, title, table, detail, kind, tab, time) =>
    result.push({ key, title, table, detail, kind, tab, time });
  const data = kitchen ? { orders: snapshot } : snapshot;
  const names = new Map((data.tables || []).map((t) => [t.id, t.name]));
  for (const o of data.firstOrders || []) {
    add(
      "first:" + o.id,
      "New order awaiting approval",
      o.tableName || names.get(o.tableId) || "Table",
      (o.quote?.items || []).map((i) => i.quantity + " × " + i.name).join(", "),
      "order",
      "Tables",
      null,
    );
  }
  for (const o of data.orders || []) {
    if (!orderStatuses[o.status]) continue;
    add(
      "order:" + o.id + ":" + o.status,
      orderStatuses[o.status],
      o.tableName || "Table",
      (o.items || []).map((i) => i.quantity + " × " + i.name).join(", "),
      "order",
      "Home",
      o.createdAt,
    );
  }
  for (const r of data.requests || []) {
    const type = requests[r.type];
    if (!type || (r.status && r.status !== "OPEN")) continue;
    add(
      "request:" + r.id,
      type[0],
      r.tableName || "Table",
      "",
      type[1],
      "Requests",
      r.createdAt,
    );
  }
  for (const c of data.tableCalls || []) {
    add(
      "call:" + c.id,
      "Waiter requested",
      names.get(c.tableId) || "Table",
      "",
      "waiter",
      "Requests",
      c.createdAt,
    );
  }
  return result;
}

// Keep deduplication bounded for long-running restaurant terminals.
// Currently visible keys are never evicted, even if a snapshot is large.
export function newTaskEvents(events, seen, limit = 4096) {
  const current = new Set(events.map((event) => event.key));
  const arrived = [];
  for (const event of events) {
    if (seen.has(event.key)) continue;
    seen.add(event.key);
    arrived.push(event);
  }
  if (seen.size > limit) {
    for (const key of seen) {
      if (seen.size <= limit) break;
      if (!current.has(key)) seen.delete(key);
    }
  }
  return arrived;
}
