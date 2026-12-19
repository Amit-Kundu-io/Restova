import React, { useState, useCallback, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Utensils,
  ShoppingBag,
  ReceiptText,
  ConciergeBell,
  GlassWater,
  Home,
} from "lucide-react";
import { api, money } from "./api";
import { useVisit } from "./guest/useVisit";
import { readGuestCart, writeGuestData } from "./guest/persistence";
import RestaurantMenu from "./guest/layouts/RestaurantMenu";
import Cart from "./guest/Cart";
import Payment from "./guest/Payment";

export default function Guest({ qr }) {
  const q = useQuery({
    queryKey: ["menu", qr],
    queryFn: () => api("/public/tables/" + qr + "/menu"),
    refetchInterval: 30000,
  });
  const session = useVisit(qr);
  const [tab, setTab] = useState(() =>
    session.pending || session.active ? "payment" : "home",
  );
  const [cart, setCart] = useState(() => readGuestCart(qr));
  const [notice, setNotice] = useState("");
  const previousVisit = useRef(session.visit);
  useEffect(() => {
    if (previousVisit.current && !session.visit) setCart({});
    previousVisit.current = session.visit;
  }, [session.visit]);
  useEffect(() => {
    if (session.recovered) {
      setCart({});
      setTab("payment");
    }
  }, [session.recovered]);
  const wasPending = useRef(session.pending);
  useEffect(() => {
    if (
      wasPending.current &&
      session.active &&
      q.data?.showFoodStatus === false
    ) {
      setTab("payment");
      window.scrollTo({ top: 0 });
    }
    wasPending.current = session.pending;
  }, [session.pending, session.active, q.data?.showFoodStatus]);
  useEffect(() => {
    writeGuestData("cart", qr, cart);
  }, [qr, cart]);
  const adjust = useCallback(
    (key, delta) =>
      setCart((c) => ({
        ...c,
        [key]: Math.max(0, Math.min(20, (c[key] || 0) + delta)),
      })),
    [],
  );
  const go = (t) => {
    setTab(t);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  if (!q.data)
    return (
      <main>
        <h2>{q.error ? "Menu unavailable" : "Opening your menu…"}</h2>
        {q.error && (
          <>
            <p role="alert">{q.error.message}</p>
            <button onClick={() => q.refetch()}>Try again</button>
          </>
        )}
      </main>
    );
  const menu = q.data,
    count = menu.items.reduce(
      (n, x) => n + (x.available ? cart[x.id] || 0 : 0),
      0,
    ),
    bill = session.feed.data?.bill;
  const requests = session.feed.data?.requests || [];
  const blocked =
    session.pending ||
    session.recovering ||
    !!bill ||
    (session.active && (!session.feed.data || !!session.feed.error));
  const total =
    menu.items.reduce(
      (n, x) =>
        n + (x.available ? Math.round(x.price * 100) * (cart[x.id] || 0) : 0),
      0,
    ) / 100;
  const tabs = [
    ["home", "Home", Home],
    ["cart", "Cart", ShoppingBag],
    ["payment", session.pending ? "Orders" : "Payment", ReceiptText],
  ];
  return (
    <div
      className={
        "guest-app theme-" + (menu.themeStyle || "MODERN").toLowerCase()
      }
    >
      <header className="guest-header">
        <div className="mark grow">
          <Utensils />
          {menu.restaurantName}
        </div>
        <span className="pill">{menu.tableName}</span>
      </header>
      <main className="guest-main">
        <section className="guest-hero">
          <div>
            <span className="hero-table">{menu.tableName}</span>
            <h1>
              Welcome to
              <br />
              {menu.restaurantName}
            </h1>
            <p>Choose your favorites and order right from your table.</p>
          </div>
          <div className="guest-service">
            <button
              className="service-primary"
              disabled={
                session.busy || requests.some((x) => x.type === "CALL_WAITER")
              }
              onClick={() =>
                session.callWaiter(() =>
                  setNotice(
                    "Waiter requested. Someone will be with you shortly.",
                  ),
                )
              }
            >
              <ConciergeBell size={23} /> Call waiter
            </button>
            {session.active && !bill && (
              <button
                className="service-secondary"
                disabled={
                  session.busy ||
                  requests.some((x) => x.type === "WATER_BOTTLE")
                }
                onClick={() =>
                  session.send("requests", { type: "WATER_BOTTLE" }, () =>
                    setNotice("Water requested."),
                  )
                }
              >
                <GlassWater size={20} /> Water
              </button>
            )}
          </div>
        </section>
        {notice && (
          <div className="notice" role="status">
            {notice}
            <button className="light" onClick={() => setNotice("")}>
              Dismiss
            </button>
          </div>
        )}
        <p role="alert">{session.error}</p>
        {session.recovering &&
          (session.recoveryError ? (
            <article>
              <p role="alert">
                Could not check your previous order. Retry before placing a new
                order.
              </p>
              <button onClick={() => session.retryRecovery()}>
                Retry order recovery
              </button>
            </article>
          ) : (
            <p role="status">Checking your previous order…</p>
          ))}
        {session.pending && tab !== "payment" && (
          <button className="light full" onClick={() => go("payment")}>
            Order awaiting staff approval · View status
          </button>
        )}
        {tab === "home" && (
          <RestaurantMenu
            menu={menu}
            cart={cart}
            adjust={adjust}
            disabled={blocked || session.busy}
          />
        )}
        {tab === "cart" && (
          <Cart
            menu={menu}
            cart={cart}
            adjust={adjust}
            busy={session.busy}
            blocked={blocked}
            onMenu={() => go("home")}
            submit={(draft, done) =>
              session.submit(draft, () => {
                writeGuestData("cart", qr, {});
                setCart({});
                done();
                go("payment");
              })
            }
          />
        )}
        {tab === "payment" && (
          <Payment menu={menu} session={session} onMenu={() => go("home")} />
        )}
      </main>
      {tab === "home" && count > 0 && (
        <div className="cart-float">
          <button onClick={() => go("cart")}>
            <ShoppingBag size={20} />
            <span>
              {count} items · {money(total, menu.currency)}
            </span>
            <b>Review cart →</b>
          </button>
        </div>
      )}
      <footer className="bottom-nav" aria-label="Customer navigation">
        {tabs.map(([key, label, Icon]) => (
          <button
            key={key}
            aria-current={tab === key ? "page" : undefined}
            className={tab === key ? "selected" : ""}
            onClick={() => go(key)}
          >
            <Icon size={23} />
            <span>
              {label}
              {key === "cart" && count > 0 ? " (" + count + ")" : ""}
            </span>
          </button>
        ))}
      </footer>
    </div>
  );
}
