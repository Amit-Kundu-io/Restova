import React, { memo } from "react";
import { Clock3 } from "lucide-react";
import { human } from "../api";
export const Ticket = memo(function Ticket({ order: o, act, role }) {
  const first = !!o.quote;
  const status = first ? "PENDING" : o.status;
  const base = "/staff/sessions/" + o.sessionId + "/orders/" + o.id + "/status";
  const step = (s) => act(base, "PATCH", { status: s });
  const admin = role === "RESTAURANT_ADMIN";
  return (
    <article className={"ticket " + status}>
      <div className="row">
        <h3 className="grow">{o.tableName}</h3>
        <small>{human(status)}</small>
      </div>
      <div className="row muted">
        <Clock3 size={15} />
        {first
          ? o.requiresCode
            ? "Verify at table"
            : "Awaiting approval"
          : new Date(o.createdAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
      </div>
      <section className="grow">
        {(o.quote || o).items.map((i, n) => (
          <div className="line" key={n}>
            <b>
              {i.quantity} × {i.name}
            </b>
            {i.note && <p>{i.note}</p>}
          </div>
        ))}
        {o.note && <blockquote>{o.note}</blockquote>}
      </section>
      {first ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act("/staff/first-orders/" + o.id + "/approve", "POST", {
              confirmationCode:
                e.currentTarget.elements.code?.value.trim() || null,
            });
          }}
        >
          {o.requiresCode && (
            <input
              name="code"
              pattern="[A-Fa-f0-9]{8}"
              required
              aria-label="Table code"
              placeholder="8-character table code"
            />
          )}
          <button>
            {o.requiresCode ? "Verify & approve" : "Approve order"}
          </button>
        </form>
      ) : (
        <>
          {status === "PENDING" && (
            <button onClick={() => step("PLACED")}>Approve</button>
          )}
          {(admin || role === "KITCHEN") && status === "PLACED" && (
            <button onClick={() => step("PREPARING")}>Start cooking</button>
          )}
          {(admin || role === "KITCHEN") && status === "PREPARING" && (
            <button onClick={() => step("READY")}>Mark ready</button>
          )}
          {role !== "KITCHEN" && status === "READY" && (
            <button onClick={() => step("SERVED")}>Mark served</button>
          )}
        </>
      )}
      {(status === "PENDING" ||
        (admin && ["PLACED", "PREPARING"].includes(status))) && (
        <button
          className="danger"
          onClick={() =>
            confirm("Cancel this order?") &&
            (first
              ? act("/staff/first-orders/" + o.id + "/reject", "POST")
              : step("CANCELLED"))
          }
        >
          {status === "PENDING" ? "Reject" : "Cancel order"}
        </button>
      )}
    </article>
  );
});
