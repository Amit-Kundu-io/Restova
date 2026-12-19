import React, { useState, useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import Notifications from "./staff/notifications/Notifications";
import {
  ChefHat,
  Home,
  LayoutGrid,
  Bell,
  Settings as SettingsIcon,
  ReceiptText,
} from "lucide-react";
import { cache, human, useAction, useFeed } from "./api";
import { Pager } from "./components/Forms";
import { Ticket } from "./staff/Ticket";
import Tables, { tableStatus } from "./staff/Tables";
import Requests from "./staff/Requests";
import Settings from "./staff/Settings";
import Bills from "./staff/Bills";

export default function Staff({ user, call, onSignout }) {
  const role = user.role,
    tenant = user.restaurantId,
    kitchen = role === "KITCHEN",
    admin = role === "RESTAURANT_ADMIN";
  const [tab, choose] = useState(role === "WAITER" ? "Tables" : "Home"),
    [page, setPage] = useState(0),
    [filter, setFilter] = useState(""),
    [receipt, setReceipt] = useState("");
  const go = useCallback((t) => {
    choose(t);
    setPage(0);
    setFilter("");
  }, []);
  const { run, busy, error } = useAction();
  const current = ["Home", "Requests"].includes(tab) ? page : 0;
  const q = useFeed(
    "staff:" + tenant + ":" + role,
    () =>
      call(
        "/staff/" + (kitchen ? "kitchen" : "dashboard") + "?page=" + current,
      ),
    user.accessToken,
    "/topic/" + (kitchen ? "kitchen/" : "floor/") + tenant,
    undefined,
    current,
  );
  // Keep the newest task page observed even when browsing older dashboard pages.
  // Shares the existing feed cache and WebSocket invalidation (no second connection).
  const notificationFeed = useQuery({
    queryKey: ["feed", "staff:" + tenant + ":" + role, 0],
    queryFn: () =>
      call("/staff/" + (kitchen ? "kitchen" : "dashboard") + "?page=0"),
    enabled: current !== 0,
    refetchInterval:
      current === 0
        ? false
        : (query) =>
            [401, 403].includes(query.state.error?.status)
              ? false
              : q.live
                ? 60000
                : 10000,
  });
  const refresh = useCallback(
    () =>
      cache.invalidateQueries({
        queryKey: ["feed", "staff:" + tenant + ":" + role],
      }),
    [tenant, role],
  );
  const act = (path, method = "POST", data) =>
    run(async () => {
      await call(path, method, data);
      await refresh();
    });
  const {
    orders = [],
    firstOrders = [],
    tables = [],
    requests = [],
    tableCalls = [],
  } = kitchen ? { orders: q.data } : q.data || {};
  const list = useMemo(
    () =>
      [...firstOrders, ...orders].filter((o) =>
        filter
          ? o.status === filter || (filter === "PENDING" && o.quote)
          : !["SERVED", "CANCELLED"].includes(o.status),
      ),
    [firstOrders, orders, filter],
  );
  const paymentCount = requests.filter((r) => r.type === "REQUEST_BILL").length;
  const tabs = kitchen
    ? [["Home", ChefHat]]
    : [
        ["Home", Home],
        ["Tables", LayoutGrid],
        ["Requests", Bell],
        ...(admin
          ? [
              ["Bills", ReceiptText],
              ["Settings", SettingsIcon],
            ]
          : []),
      ];
  const showBill = (text) => {
    setReceipt(text);
    go("Bills");
  };
  return (
    <main className="staff-main">
      <div className="staff-title">
        <div>
          <small>{human(role)}</small>
          <h1>
            {kitchen
              ? "Kitchen queue"
              : admin
                ? "Restaurant overview"
                : "Waiter station"}
          </h1>
        </div>
        <div className="staff-notification-actions">
          <span className="pill live-pill">
            {q.live ? "● Live" : "● Syncing"}
          </span>
          <Notifications
            key={tenant + ":" + role + ":" + user.userId}
            storageScope={tenant + ":" + role + ":" + user.userId}
            snapshot={current === 0 ? q.data : notificationFeed.data}
            kitchen={kitchen}
            navigate={go}
          />
        </div>
      </div>
      {!kitchen && (
        <div className="metrics">
          <button onClick={() => go("Tables")}>
            <span>Occupied tables</span>
            <b>{tables.filter((t) => tableStatus(t) === "Occupied").length}</b>
          </button>
          <button onClick={() => go("Tables")}>
            <span>Reserved tables</span>
            <b>{tables.filter((t) => tableStatus(t) === "Reserved").length}</b>
          </button>
          <button onClick={() => go("Requests")}>
            <span>Open requests</span>
            <b>{requests.length + tableCalls.length}</b>
          </button>
          <button
            className={paymentCount ? "metric-payment" : ""}
            onClick={() => go("Tables")}
          >
            <span>Payment requests</span>
            <b>{paymentCount}</b>
          </button>
        </div>
      )}
      <nav className="staff-tabs" aria-label="Team navigation">
        {tabs.map(([t, Icon]) => (
          <button
            key={t}
            className={tab === t ? "active" : "light"}
            aria-current={tab === t ? "page" : undefined}
            onClick={() => go(t)}
          >
            <Icon size={19} />
            {t}
            {t === "Requests" && requests.length + tableCalls.length > 0 && (
              <span className="tab-count">
                {requests.length + tableCalls.length}
              </span>
            )}
          </button>
        ))}
      </nav>
      <p role="alert">{error || q.error?.message}</p>
      {q.isPending && <p>Loading restaurant activity…</p>}
      <fieldset disabled={busy}>
        {tab === "Home" && (
          <section>
            <div className="section-heading">
              <div>
                <h2>Current orders</h2>
                <p>{list.length} tickets in this page</p>
              </div>
              <select
                aria-label="Filter orders"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="">Active orders</option>
                {(kitchen
                  ? ["PLACED", "PREPARING", "READY"]
                  : [
                      "PENDING",
                      "PLACED",
                      "PREPARING",
                      "READY",
                      "SERVED",
                      "CANCELLED",
                    ]
                ).map((s) => (
                  <option key={s} value={s}>
                    {human(s)}
                  </option>
                ))}
              </select>
            </div>
            <div className="cards">
              {list.map((o) => (
                <Ticket key={o.id} order={o} role={role} act={act} />
              ))}
            </div>
            {!list.length && (
              <article className="empty">
                <ChefHat size={40} />
                <h3>No orders here</h3>
              </article>
            )}
            <Pager
              page={page}
              setPage={setPage}
              more={Math.max(orders.length, firstOrders.length) >= 100}
            />
          </section>
        )}
        {tab === "Tables" && (
          <Tables
            tables={tables}
            requests={requests}
            tableCalls={tableCalls}
            orders={orders}
            firstOrders={firstOrders}
            call={call}
            refresh={refresh}
            admin={admin}
            onBill={showBill}
          />
        )}
        {tab === "Requests" && (
          <>
            <Requests
              requests={requests}
              tableCalls={tableCalls}
              tables={tables}
              act={act}
            />
            <Pager
              page={page}
              setPage={setPage}
              more={requests.length >= 100}
            />
          </>
        )}
        {tab === "Settings" && admin && (
          <Settings
            user={user}
            call={call}
            tables={tables}
            refresh={refresh}
            onSignout={onSignout}
          />
        )}
        {tab === "Bills" && admin && (
          <Bills
            tenant={tenant}
            call={call}
            page={page}
            setPage={setPage}
            initialReceipt={receipt}
          />
        )}
      </fieldset>
    </main>
  );
}
