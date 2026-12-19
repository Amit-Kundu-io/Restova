import React from "react";
import { useAction } from "../api";

export function Editor({ children, submit, label }) {
  const { busy, error, run } = useAction();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const el = e.currentTarget;
        const data = Object.fromEntries(new FormData(el));
        run(async () => {
          await submit(data);
          el.reset();
        });
      }}
    >
      {children}
      <button disabled={busy}>{label}</button>
      <strong role="alert">{error}</strong>
    </form>
  );
}
export function Pager({ page, setPage, more }) {
  return (
    !!(more || page) && (
      <div className="row">
        <button disabled={!page} onClick={() => setPage(page - 1)}>
          Previous
        </button>{" "}
        Page {page + 1}{" "}
        <button disabled={!more} onClick={() => setPage(page + 1)}>
          Next
        </button>
      </div>
    )
  );
}
