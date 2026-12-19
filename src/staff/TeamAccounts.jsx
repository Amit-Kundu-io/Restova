import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAction, human } from "../api";

function AccountForm({ call, account, refresh }) {
  const { run, busy, error } = useAction();
  const [saved, setSaved] = useState(false);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const d = new FormData(form);
        const password = d.get("password");
        setSaved(false);
        run(async () => {
          await call(
            "/staff/accounts" + (account ? "/" + account.id : ""),
            account ? "PUT" : "POST",
            {
              email: String(d.get("email")).trim(),
              role: d.get("role"),
              enabled: d.get("enabled") === "on",
              ...(password ? { password } : {}),
            },
          );
          if (!account) form.reset();
          else form.elements.password.value = "";
          setSaved(true);
          await refresh();
        });
      }}
    >
      <label>
        Login email
        <input
          name="email"
          type="email"
          defaultValue={account?.email}
          required
          maxLength={254}
        />
      </label>
      <label>
        Role
        <select name="role" defaultValue={account?.role || "WAITER"}>
          <option value="WAITER">Waiter</option>
          <option value="KITCHEN">Kitchen staff</option>
        </select>
      </label>
      <label className="check-row">
        <input
          name="enabled"
          type="checkbox"
          defaultChecked={account?.enabled ?? true}
        />{" "}
        Active account
      </label>
      <label>
        {account ? "New password (optional reset)" : "Password"}
        <input
          type="password"
          name="password"
          autoComplete="new-password"
          required={!account}
          minLength={12}
          maxLength={72}
        />
      </label>
      {account && (
        <p>
          Leave blank to keep the existing password. No old password is
          required.
        </p>
      )}
      <button disabled={busy}>{account ? "Save changes" : "Add staff"}</button>
      {error && <p role="alert">{error}</p>}
      {saved && <p role="status">Account saved.</p>}
    </form>
  );
}

export default function TeamAccounts({ call, tenant }) {
  const [page, setPage] = useState(0);
  const q = useQuery({
    queryKey: ["team-accounts", tenant, page],
    queryFn: () => call("/staff/accounts?page=" + page),
  });
  const accounts = q.data || [];
  return (
    <section>
      <article>
        <h3>Add staff member</h3>
        <AccountForm call={call} refresh={q.refetch} />
      </article>
      <h3>Restaurant team</h3>
      {q.error && <p role="alert">{q.error.message}</p>}
      {q.isLoading && <p>Loading staff…</p>}
      {!q.isLoading && !q.error && accounts.length === 0 && (
        <p>No staff on this page.</p>
      )}
      <div className="cards">
        {accounts.map((account) => (
          <article key={account.id}>
            <h3>{account.email}</h3>
            <p>
              {human(account.role)} · {account.enabled ? "Active" : "Disabled"}
            </p>
            {["WAITER", "KITCHEN"].includes(account.role) ? (
              <details>
                <summary>Edit or reset password</summary>
                <AccountForm
                  key={account.email + account.role + account.enabled}
                  call={call}
                  account={account}
                  refresh={q.refetch}
                />
              </details>
            ) : (
              <p>Administrator account · managed separately</p>
            )}
          </article>
        ))}
      </div>
      <div className="row">
        <button
          className="light"
          disabled={page === 0}
          onClick={() => setPage((p) => p - 1)}
        >
          Previous
        </button>
        <span>Page {page + 1}</span>
        <button
          className="light"
          disabled={accounts.length < 100}
          onClick={() => setPage((p) => p + 1)}
        >
          Next
        </button>
      </div>
    </section>
  );
}
