import React from "react";
import { RequestChip } from "./Tables";
import { Bell } from "lucide-react";

export default function Requests({ requests, tableCalls, tables, act }) {
  const all = [
    ...requests.map((r) => ({ ...r, preVisit: false })),
    ...tableCalls.map((r) => ({
      ...r,
      preVisit: true,
      type: "CALL_WAITER",
      tableName: tables.find((t) => t.id === r.tableId)?.name || "Table",
    })),
  ].sort(
    (a, b) =>
      Number(b.type === "REQUEST_BILL") - Number(a.type === "REQUEST_BILL") ||
      new Date(a.createdAt) - new Date(b.createdAt),
  );
  return (
    <section>
      <h2>Service requests</h2>
      <p>Help diners and mark requests complete.</p>
      {!all.length && (
        <article className="empty">
          <Bell size={36} />
          <h3>All caught up</h3>
          <p>No open service requests.</p>
        </article>
      )}
      {all.map((r) => (
        <article key={r.id} className="row request-row">
          <div className="grow">
            <h3>{r.tableName}</h3>
            <p>
              {new Date(r.createdAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
              {r.preVisit ? " · QR scan" : ""}
            </p>
          </div>
          <RequestChip type={r.type} />
          {r.type === "REQUEST_BILL" ? (
            <small>Awaiting billing</small>
          ) : (
            <button
              className="light"
              onClick={() =>
                act(
                  r.preVisit
                    ? "/staff/table-calls/" + r.id + "/resolve"
                    : "/staff/sessions/" +
                        r.sessionId +
                        "/requests/" +
                        r.id +
                        "/resolve",
                  "PATCH",
                )
              }
            >
              Complete
            </button>
          )}
        </article>
      ))}
    </section>
  );
}
