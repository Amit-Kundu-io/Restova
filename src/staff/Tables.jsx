import React, { useState } from "react";
import {
  Bell,
  GlassWater,
  ReceiptText,
  Users,
  Printer,
  KeyRound,
} from "lucide-react";
import { useAction, human, money } from "../api";
import { Ticket } from "./Ticket";
export const requestLabel = {
  CALL_WAITER: "Call waiter",
  WATER_BOTTLE: "Water",
  REQUEST_BILL: "Payment requested",
};
export const tableStatus = (t) =>
  !t.enabled
    ? "Disabled"
    : t.occupied
      ? "Occupied"
      : t.reserved
        ? "Reserved"
        : "Available";
export function RequestChip({ type }) {
  const Icon =
    type === "REQUEST_BILL"
      ? ReceiptText
      : type === "WATER_BOTTLE"
        ? GlassWater
        : Bell;
  return (
    <span
      className={
        "request-chip " + (type === "REQUEST_BILL" ? "payment-chip" : "")
      }
    >
      <Icon size={15} />
      {requestLabel[type] || human(type)}
    </span>
  );
}
function TableForm({ table, call, refresh }) {
  const { run, busy, error } = useAction();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(e.currentTarget));
        run(async () => {
          await call(
            "/staff/tables" + (table ? "/" + table.id : ""),
            table ? "PUT" : "POST",
            { name: d.name, capacity: Number(d.capacity) },
          );
          await refresh();
        });
      }}
    >
      <label>
        Table name
        <input name="name" maxLength={40} required defaultValue={table?.name} />
      </label>
      <label>
        Seats
        <input
          name="capacity"
          type="number"
          min="1"
          max="100"
          required
          defaultValue={table?.capacity || 2}
        />
      </label>
      <button disabled={busy}>{table ? "Save changes" : "Add table"}</button>
      <p role="alert">{error}</p>
    </form>
  );
}
export function TableEditor({ tables, call, refresh }) {
  const { run, busy, error } = useAction();
  return (
    <section>
      <article>
        <h3>Add a table</h3>
        <TableForm call={call} refresh={refresh} />
      </article>
      <p role="alert">{error}</p>
      <div className="cards">
        {tables.map((t) => (
          <article key={t.id}>
            <h3>{t.name}</h3>
            <p>
              {t.capacity} seats · {tableStatus(t)}
            </p>
            {!t.occupied && (
              <details>
                <summary>Edit table</summary>
                <TableForm table={t} call={call} refresh={refresh} />
              </details>
            )}
            {!t.occupied && (
              <button
                className="light"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await call("/staff/tables/" + t.id + "/enabled", "PATCH", {
                      enabled: !t.enabled,
                    });
                    await refresh();
                  })
                }
              >
                {t.enabled ? "Disable table" : "Enable table"}
              </button>
            )}
            <button
              className="light"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const blob = await call("/staff/tables/" + t.id + "/qr.png");
                  const link = document.createElement("a");
                  link.href = URL.createObjectURL(blob);
                  link.download = t.name + ".png";
                  link.click();
                  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
                })
              }
            >
              Download QR
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
function FloorCard({
  table: t,
  requests,
  publicCalls,
  orders,
  pending,
  call,
  refresh,
  admin,
  onBill,
}) {
  const { run, busy, error } = useAction();
  const [code, setCode] = useState(null),
    [billInfo, setBillInfo] = useState(null),
    [verified, setVerified] = useState(false);
  const base = "/staff/tables/" + t.id;
  const activity = requests.filter((r) => r.sessionId === t.sessionId);
  const pay = activity.some((r) => r.type === "REQUEST_BILL");
  const calls = publicCalls.filter((c) => c.tableId === t.id);
  const rounds = orders.filter(
    (o) => o.sessionId === t.sessionId && o.status !== "CANCELLED",
  );
  const update = (path, method = "POST", body) =>
    run(async () => {
      await call(path, method, body);
      await refresh();
    });
  const generate = () =>
    run(async () => {
      const path = "/staff/sessions/" + t.sessionId + "/bill";
      await call(path, "POST", {
        verifiedPhone: verified ? billInfo.phone : null,
      });
      const receipt = await call(path + "/receipt");
      setBillInfo(null);
      await refresh();
      onBill(receipt);
    });
  return (
    <article className={"table-card " + (pay ? "payment-priority" : "")}>
      <div className="row table-head">
        <div className="table-icon">
          <Users size={23} />
        </div>
        <div className="grow">
          <h3>{t.name}</h3>
          <p>{t.capacity} seats</p>
        </div>
        <span className={"status-pill " + tableStatus(t).toLowerCase()}>
          {tableStatus(t)}
        </span>
      </div>
      {pending.length > 0 && (
        <section aria-label={"Pending orders for " + t.name}>
          <span className="request-chip">
            {pending.length} {pending.length === 1 ? "order" : "orders"}{" "}
            awaiting approval
          </span>
          <fieldset disabled={busy}>
            {pending.map((order) => (
              <Ticket
                key={order.id}
                order={order}
                role={admin ? "RESTAURANT_ADMIN" : "WAITER"}
                act={update}
              />
            ))}
          </fieldset>
        </section>
      )}
      {calls.map((c) => (
        <div className="row activity" key={c.id}>
          <RequestChip type="CALL_WAITER" />
          <span className="grow" />
          <button
            className="light"
            disabled={busy}
            onClick={() =>
              update("/staff/table-calls/" + c.id + "/resolve", "PATCH")
            }
          >
            Resolve
          </button>
        </div>
      ))}
      {activity.map((r) => (
        <div className="row activity" key={r.id}>
          <RequestChip type={r.type} />
          <span className="grow" />
          {r.type === "REQUEST_BILL" ? (
            <small>Awaiting bill</small>
          ) : (
            <button
              className="light"
              disabled={busy}
              onClick={() =>
                update(
                  "/staff/sessions/" +
                    r.sessionId +
                    "/requests/" +
                    r.id +
                    "/resolve",
                  "PATCH",
                )
              }
            >
              Done
            </button>
          )}
        </div>
      ))}
      {rounds.length > 0 && (
        <details>
          <summary>
            {rounds.length} order{rounds.length !== 1 ? "s" : ""} in current
            feed
          </summary>
          {rounds.map((o) => (
            <p key={o.id}>
              {o.items.map((i) => i.quantity + " × " + i.name).join(", ")} ·{" "}
              {human(o.status)}
            </p>
          ))}
        </details>
      )}
      {t.enabled && (
        <div className="table-actions">
          {admin && !t.occupied && pending.length === 0 && (
            <button
              className="light"
              disabled={busy}
              onClick={() =>
                update(base + "/reserved", "PATCH", { enabled: !t.reserved })
              }
            >
              {t.reserved ? "Release reservation" : "Reserve"}
            </button>
          )}
          {!t.occupied && pending.length === 0 && (
            <button
              className="light"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  setCode(await call(base + "/open", "POST"));
                  await refresh();
                })
              }
            >
              Open table
            </button>
          )}
          {t.occupied && (
            <>
              <button
                className="light"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    if (
                      !confirm(
                        "Reissue access? This revokes the previous guest device.",
                      )
                    )
                      return;
                    setCode(await call(base + "/reissue", "POST"));
                    await refresh();
                  })
                }
              >
                <KeyRound size={16} /> Reissue code
              </button>
              {admin && (
                <button
                  className={pay ? "" : "light"}
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      setVerified(false);
                      setBillInfo(
                        await call(
                          "/staff/sessions/" + t.sessionId + "/loyalty",
                        ),
                      );
                    })
                  }
                >
                  <ReceiptText size={16} /> Create payment slip
                </button>
              )}
              <button
                className="light"
                disabled={busy}
                onClick={() =>
                  confirm("Close the empty or settled table?") &&
                  update(base + "/close")
                }
              >
                Close table
              </button>
            </>
          )}
        </div>
      )}
      {code && t.occupied && (
        <div className="code-box">
          <b>Activation code (5 minutes)</b>
          <code>{code.activationCode}</code>
          <button className="light" onClick={() => setCode(null)}>
            Hide
          </button>
        </div>
      )}
      {admin && billInfo && t.occupied && (
        <div className="billing-panel">
          <h3>Issue payment slip</h3>
          <p>All orders must be served or cancelled.</p>
          {billInfo.phone && (
            <>
              <p>
                {billInfo.name} · {billInfo.phone}
                <br />
                Available points: {billInfo.points}
              </p>
              {billInfo.redeemRequested && (
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={verified}
                    onChange={(e) => setVerified(e.target.checked)}
                  />
                  I verified the customer's identity and approved the requested
                  points discount.
                </label>
              )}
            </>
          )}
          <div className="row">
            <button disabled={busy} onClick={generate}>
              <Printer size={17} /> Generate receipt
            </button>
            <button className="light" onClick={() => setBillInfo(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      <p role="alert">{error}</p>
    </article>
  );
}
export default function Tables({
  tables,
  requests,
  tableCalls,
  orders,
  firstOrders,
  call,
  refresh,
  admin,
  onBill,
}) {
  const [filter, setFilter] = useState("All");
  const payment = (t) =>
    requests.some(
      (r) => r.sessionId === t.sessionId && r.type === "REQUEST_BILL",
    );
  const pendingByTable = new Map();
  for (const order of firstOrders) {
    const entries = pendingByTable.get(order.tableId) || [];
    entries.push(order);
    pendingByTable.set(order.tableId, entries);
  }
  const pendingCount = (table) => pendingByTable.get(table.id)?.length || 0;
  const list = [...tables].sort(
    (a, b) =>
      Number(payment(b)) - Number(payment(a)) ||
      Number(pendingCount(b) > 0) - Number(pendingCount(a) > 0) ||
      Number(b.occupied) - Number(a.occupied) ||
      a.name.localeCompare(b.name),
  );
  const selected = list.filter(
    (t) =>
      filter === "All" ||
      (filter === "Payment" && payment(t)) ||
      (filter === "Awaiting approval" && pendingCount(t) > 0) ||
      tableStatus(t) === filter,
  );
  return (
    <section>
      <div className="section-heading">
        <div>
          <h2>Table activity</h2>
          <p>Payment requests first, then tables awaiting order approval.</p>
        </div>
        <span className="pill">{tables.length} tables</span>
      </div>
      <nav>
        {[
          "All",
          "Payment",
          "Awaiting approval",
          "Occupied",
          "Reserved",
          "Available",
          "Disabled",
        ].map((f) => (
          <button
            key={f}
            className={f === filter ? "active" : "light"}
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
      </nav>
      <div className="cards">
        {selected.map((t) => (
          <FloorCard
            key={t.id}
            table={t}
            requests={requests}
            publicCalls={tableCalls}
            orders={orders}
            pending={pendingByTable.get(t.id) || []}
            call={call}
            refresh={refresh}
            admin={admin}
            onBill={onBill}
          />
        ))}
      </div>
      {!selected.length && (
        <article className="empty">No tables match this filter.</article>
      )}
    </section>
  );
}
