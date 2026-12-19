import React, { useState, useEffect, useCallback, useRef } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { Utensils, ArrowRight, ScanLine, LogOut } from "lucide-react";
import { api, cache, useAction, id } from "./api";
import { browserDeviceStore, deviceTransport } from "./deviceSession";
import { createStaffSession } from "./staffSession";
import {
  readStaffCredential,
  saveStaffCredential,
  clearStaffCredential,
} from "./staffPersistence";
import Guest from "./Guest";
import Staff from "./Staff";

import "./style.css";

function Login({ onLogin, notice }) {
  const { busy, error, run } = useAction();
  return (
    <main className="login">
      <section className="cover">
        <div className="mark">
          <Utensils /> Restova
        </div>
        <h1>
          Good food.
          <br />
          Great service.
        </h1>
        <div className="row">
          <ScanLine size={34} /> Dining here? Scan the QR on your table to
          order.
        </div>
      </section>
      <form
        className="signin"
        onSubmit={(e) => {
          e.preventDefault();
          const form = Object.fromEntries(new FormData(e.currentTarget));
          run(async () => {
            const pair = await api("/auth/login", "POST", form);
            if (pair.role === "SUPER_ADMIN") {
              await api(
                "/auth/logout",
                "POST",
                { refreshToken: pair.refreshToken },
                pair.accessToken,
              );
              throw new Error("Use the separate platform admin application.");
            }
            onLogin(pair);
          });
        }}
      >
        <small>RESTOVA / TEAM</small>
        <h2>Sign in</h2>
        <p>For restaurant staff, managers and kitchen teams</p>
        <label>
          Email
          <input
            required
            type="email"
            name="email"
            autoComplete="username"
            placeholder="you@restaurant.com"
          />
        </label>
        <label>
          Password
          <input
            required
            name="password"
            type="password"
            autoComplete="current-password"
          />
        </label>
        <button disabled={busy}>
          Sign in <ArrowRight size={18} />
        </button>
        <strong role="alert">{error || notice}</strong>
      </form>
    </main>
  );
}
function Team() {
  const [user, setUser] = useState(null);
  const session = useRef(null);
  const deviceId = useRef(null);
  const [device] = useState(browserDeviceStore);
  const [notice, setNotice] = useState("");
  const [restoring, setRestoring] = useState(true);
  const [restoreError, setRestoreError] = useState("");
  const login = useCallback(
    (pair, restore = false, record = null) => {
      session.current?.end();
      cache.clear();
      setNotice("");
      setRestoreError("");
      let transport = null;
      if (device) {
        try {
          const saved = record || { id: id(), pair };
          if (!record) device.write(saved);
          deviceId.current = saved.id;
          transport = deviceTransport(device, saved.id, api);
          clearStaffCredential();
        } catch {
          deviceId.current = null;
        }
      }
      const active = createStaffSession(
        pair,
        transport?.request || api,
        (next) => {
          if (session.current !== active) return;
          if (!transport) saveStaffCredential(next);
          setRestoreError("");
          setUser(next);
        },
        (message) => {
          if (session.current !== active) return;
          session.current = null;
          if (transport) transport.clear();
          deviceId.current = null;
          clearStaffCredential();
          setRestoreError("");
          setUser(null);
          setNotice(message);
          cache.clear();
        },
        Date.now,
        transport?.sync,
        Boolean(transport),
      );
      session.current = active;
      if (restore) {
        return active
          .refresh()
          .catch(() => {
            if (session.current === active)
              setRestoreError(
                "Could not reach the server. Your saved login is retained.",
              );
          })
          .finally(() => setRestoring(false));
      }
      if (!transport) saveStaffCredential(pair);
      setUser(pair);
      setRestoring(false);
    },
    [device],
  );
  useEffect(() => {
    const record = device?.read();
    const saved = record?.pair || readStaffCredential();
    if (saved) void login(saved, true, record);
    else setRestoring(false);
  }, [login, device]);
  useEffect(() => {
    if (!device) return;
    const sync = (event) => {
      if (event.key !== device.key && event.key !== null) return;
      const current = session.current;
      const record = device.read();
      if (!current || !deviceId.current) return;
      if (record?.id !== deviceId.current)
        current.detach("Signed out or switched accounts in another tab.");
      else current.adopt(record.pair);
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [device]);
  useEffect(() => {
    if (!user) return;
    const active = session.current;
    // Use the relative lifetime returned by the backend, independent of the
    // device clock. Short-lived tokens are renewed near expiry without a loop.
    const lifetime = user.accessTokenExpiresInSeconds * 1000;
    const delay = Math.max(1000, lifetime - Math.min(30000, lifetime / 5));
    const timer = setTimeout(() => active?.refresh().catch(() => {}), delay);
    return () => clearTimeout(timer);
  }, [user]);
  const call = useCallback((path, method, body) => {
    const active = session.current;
    if (!active) return Promise.reject(new Error("Sign in again"));
    return active.call(path, method, body);
  }, []);
  if (restoring)
    return (
      <main>
        <p role="status">Restoring your session…</p>
      </main>
    );
  if (!user && restoreError)
    return (
      <main>
        <p role="alert">{restoreError}</p>
        <div className="row">
          <button
            onClick={() => {
              const active = session.current;
              if (!active) return;
              setRestoring(true);
              active
                .refresh()
                .catch(() => {})
                .finally(() => setRestoring(false));
            }}
          >
            Retry connection
          </button>
          <button className="light" onClick={() => session.current?.end()}>
            Sign out
          </button>
        </div>
      </main>
    );
  if (!user) return <Login onLogin={login} notice={notice} />;

  return (
    <>
      <header>
        <div className="mark">
          <Utensils />
          Restova
        </div>
        <span className="grow">{user.email}</span>
        <button className="light" onClick={() => session.current?.end()}>
          <LogOut size={17} /> Sign out
        </button>
      </header>
      <Staff user={user} call={call} onSignout={() => session.current?.end()} />
    </>
  );
}
const qr = location.pathname.match(/^\/(?:(?:menu|q)\/)?([\w-]{43})\/?$/)?.[1];
createRoot(document.getElementById("root")).render(
  <QueryClientProvider client={cache}>
    {qr ? (
      <Guest qr={qr} />
    ) : location.pathname.startsWith("/menu/") ? (
      <p>Invalid table link. Scan your QR again.</p>
    ) : (
      <Team />
    )}
  </QueryClientProvider>,
);
