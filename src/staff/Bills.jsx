import React, { useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { id, money, useAction } from "../api";
import { Editor, Pager } from "../components/Forms";
export default function Bills({ tenant, call, page, setPage, initialReceipt }) {
  const q = useQuery({
    queryKey: ["feed", tenant, "bills", page],
    queryFn: () => call("/staff/bills?page=" + page),
  });
  const keys = useRef({});
  const { run, error } = useAction();
  const [receipt, setReceipt] = useState(initialReceipt || "");
  return (
    <>
      <strong role="alert">{q.error?.message || error}</strong>
      {receipt && (
        <article className="receipt">
          <pre>{receipt}</pre>
          <button onClick={() => window.print()}>Print</button>{" "}
          <button className="light" onClick={() => setReceipt("")}>
            Close
          </button>
        </article>
      )}
      {q.data?.length === 0 && <p>No bills issued.</p>}
      {q.data?.map((b) => {
        const path = "/staff/sessions/" + b.sessionId + "/bill";
        return (
          <article key={b.id}>
            <h3>
              {b.tableName} · {b.billNumber}
            </h3>
            <p>
              Total {money(b.total, b.currency)} · Balance{" "}
              {money(b.balanceDue, b.currency)}
            </p>
            <button
              className="light"
              onClick={() =>
                run(async () => setReceipt(await call(path + "/receipt")))
              }
            >
              Receipt
            </button>
            {!b.paid && (
              <Editor
                label="Record payment"
                submit={async (d) => {
                  const signature = JSON.stringify([b.id, d]);
                  await call(path + "/payments", "POST", {
                    ...d,
                    amount: +d.amount,
                    idempotencyKey: (keys.current[signature] ??= id()),
                  });
                  delete keys.current[signature];
                  setReceipt("");
                  await q.refetch();
                }}
              >
                <input
                  type="number"
                  name="amount"
                  step=".01"
                  min=".01"
                  max={b.balanceDue}
                  required
                  placeholder="Amount received"
                />
                <select name="method">
                  <option>CASH</option>
                  <option>UPI</option>
                  <option>CARD</option>
                </select>
                <input
                  name="externalReference"
                  placeholder="Payment reference (non-cash)"
                />
              </Editor>
            )}
          </article>
        );
      })}
      <Pager page={page} setPage={setPage} more={q.data?.length === 100} />
    </>
  );
}
