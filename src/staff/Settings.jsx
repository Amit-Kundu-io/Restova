import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Settings2,
  Palette,
  ShieldCheck,
  Gift,
  Utensils,
  LockKeyhole,
} from "lucide-react";
import { cache, useAction } from "../api";
import Catalog from "./Catalog";
import TeamAccounts from "./TeamAccounts";
import { TableEditor } from "./Tables";

function ConfigForm({ data, call, onSaved }) {
  const [form, setForm] = useState(data),
    [saved, setSaved] = useState(false);
  const { run, busy, error } = useAction();
  const set = (name, value) => {
    setForm((x) => ({ ...x, [name]: value }));
    setSaved(false);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const updated = await call("/staff/settings", "PUT", form);
          setForm(updated);
          setSaved(true);
          onSaved();
        });
      }}
    >
      <article>
        <div className="row">
          <Palette size={23} />
          <h3>Restaurant profile & customer theme</h3>
        </div>
        <label>
          Restaurant name
          <input
            required
            maxLength={120}
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
          />
        </label>
        <label>
          Customer page layout{" "}
          <select
            value={form.themeStyle || "MODERN"}
            onChange={(e) => set("themeStyle", e.target.value)}
          >
            <option value="MODERN">Modern</option>
            <option value="CLASSIC">Classic</option>
            <option value="WARM">Warm café</option>
          </select>
        </label>
        <p>
          Each layout uses different menu structure. Team screens remain
          consistent.
        </p>
      </article>
      <article>
        <div className="row">
          <ShieldCheck size={23} />
          <h3>Ordering & security</h3>
        </div>
        <label className="switch-line">
          <span>
            <b>Require confirmation code</b>
            <small>Staff approval still applies when disabled.</small>
          </span>
          <input
            type="checkbox"
            checked={form.requireOrderCode}
            onChange={(e) => set("requireOrderCode", e.target.checked)}
          />
        </label>
        <label className="switch-line">
          <span>
            <b>Show food status</b>
            <small>
              Let customers see order preparation and delivery status.
            </small>
          </span>
          <input
            type="checkbox"
            checked={form.showFoodStatus}
            onChange={(e) => set("showFoodStatus", e.target.checked)}
          />
        </label>
      </article>
      <article>
        <div className="row">
          <Gift size={23} />
          <h3>Loyalty rewards</h3>
        </div>
        <label className="switch-line">
          <span>
            <b>Enable loyalty program</b>
            <small>Optional name and mobile number at checkout.</small>
          </span>
          <input
            type="checkbox"
            checked={form.loyaltyEnabled}
            onChange={(e) => set("loyaltyEnabled", e.target.checked)}
          />
        </label>
        <div className="form-grid">
          <label>
            Amount paid per earned point
            <input
              type="number"
              min="1"
              max="1000000"
              required
              value={form.loyaltySpendPerPoint}
              onChange={(e) =>
                set("loyaltySpendPerPoint", Number(e.target.value))
              }
            />
          </label>
          <label>
            Maximum discount points per bill
            <input
              type="number"
              min="0"
              max="1000000"
              required
              value={form.loyaltyMaxPoints}
              onChange={(e) => set("loyaltyMaxPoints", Number(e.target.value))}
            />
          </label>
          <label>
            Maximum discount (% of total)
            <input
              type="number"
              min="0"
              max="90"
              required
              value={form.loyaltyMaxPercent}
              onChange={(e) => set("loyaltyMaxPercent", Number(e.target.value))}
            />
          </label>
        </div>
        <p>
          1 point = 1 currency unit. Points are calculated on the amount
          actually paid, rounded down. Discounts require staff confirmation.
        </p>
      </article>
      <button disabled={busy}>Save settings</button>
      {saved && <p className="success-message">Settings saved.</p>}
      <p role="alert">{error}</p>
    </form>
  );
}
function Password({ call, user, onSignout }) {
  const { run, busy, error } = useAction();
  return (
    <article>
      <div className="row">
        <LockKeyhole />
        <h3>Account security</h3>
      </div>
      <p>{user.email}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const d = Object.fromEntries(new FormData(e.currentTarget));
          run(async () => {
            await call("/auth/password", "POST", d);
            onSignout?.();
          });
        }}
      >
        <label>
          Current password
          <input
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        <label>
          New password
          <input
            name="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
          />
        </label>
        <button disabled={busy}>Change password & sign out</button>
        <p role="alert">{error}</p>
      </form>
    </article>
  );
}
export default function Settings({ call, user, tables, refresh, onSignout }) {
  const [tab, setTab] = useState("Preferences");
  const q = useQuery({
    queryKey: ["settings", user.restaurantId],
    queryFn: () => call("/staff/settings"),
  });
  return (
    <section>
      <h2>Settings</h2>
      <nav aria-label="Settings sections">
        {["Preferences", "Tables", "Menu", "Staff", "Account"].map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : "light"}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </nav>
      {tab === "Preferences" &&
        (q.data ? (
          <ConfigForm
            data={q.data}
            call={call}
            onSaved={() => {
              q.refetch();
              refresh();
              cache.invalidateQueries({ queryKey: ["menu"] });
            }}
          />
        ) : (
          <p>{q.error?.message || "Loading settings…"}</p>
        ))}
      {tab === "Tables" && (
        <TableEditor tables={tables} call={call} refresh={refresh} />
      )}
      {tab === "Menu" && <Catalog call={call} tenant={user.restaurantId} />}
      {tab === "Staff" && (
        <TeamAccounts call={call} tenant={user.restaurantId} />
      )}
      {tab === "Account" && (
        <Password call={call} user={user} onSignout={onSignout} />
      )}
    </section>
  );
}
