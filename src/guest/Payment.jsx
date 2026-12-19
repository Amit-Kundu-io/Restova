import React, { useState } from "react";
import { ReceiptText, Gift, Clock3 } from "lucide-react";
import { human, money } from "../api";

function Checkout({ menu, session, alreadyRequested }) {
  const [join, setJoin] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", redeem: false });
  const [sent, setSent] = useState(false);
  function update(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }
  return (
    <article className="checkout-card">
      <h3>Request payment</h3>
      <p>
        The restaurant will prepare your bill and collect payment at your table.
      </p>
      {menu.loyaltyEnabled && (
        <div className="loyalty-card">
          <div className="row">
            <Gift size={24} />
            <div>
              <h3>Earn dining rewards</h3>
              <p>
                1 point per {money(menu.loyaltySpendPerPoint, menu.currency)}{" "}
                paid. Save points for your next visit.
              </p>
            </div>
          </div>
          <label className="check-row">
            <input
              type="checkbox"
              checked={join}
              onChange={(e) => setJoin(e.target.checked)}
            />{" "}
            Join or use restaurant rewards (optional)
          </label>
          {join && (
            <>
              <label>
                Name
                <input
                  value={form.name}
                  required
                  maxLength={100}
                  autoComplete="name"
                  onChange={(e) => update("name", e.target.value)}
                />
              </label>
              <label>
                Mobile number
                <input
                  value={form.phone}
                  required
                  type="tel"
                  maxLength={30}
                  autoComplete="tel"
                  placeholder="+91 98765 43210"
                  onChange={(e) => update("phone", e.target.value)}
                />
              </label>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={form.redeem}
                  onChange={(e) => update("redeem", e.target.checked)}
                />{" "}
                Request a points discount (staff will verify)
              </label>
              <p className="fine-print">
                Your name and number are saved only for this restaurant's
                rewards. You can request payment without joining.
              </p>
            </>
          )}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (join && (!form.name.trim() || !form.phone.trim())) return;
          session.send("checkout", join ? form : {}, () => setSent(true));
        }}
      >
        <button
          disabled={
            session.busy || (join && (!form.name.trim() || !form.phone.trim()))
          }
          className="full"
        >
          <ReceiptText size={19} />
          {alreadyRequested || sent
            ? "Update payment request"
            : "Request payment"}
        </button>
      </form>
      {(alreadyRequested || sent) && (
        <p className="success-message" role="status">
          Payment requested. Your server has been notified.
        </p>
      )}
    </article>
  );
}
function Receipt({ bill, end }) {
  return (
    <article className="receipt checkout-card">
      <h2>Your bill</h2>
      <p>{bill.billNumber}</p>
      {bill.items.map((x, i) => (
        <div key={i} className="row cart-line">
          <span className="grow">
            {x.quantity} × {x.name}
          </span>
          <b>{money(x.amount, bill.currency)}</b>
        </div>
      ))}
      <div className="row">
        <span className="grow">Subtotal</span>
        {money(bill.subtotal, bill.currency)}
      </div>
      <div className="row">
        <span className="grow">Tax</span>
        {money(bill.tax, bill.currency)}
      </div>
      {bill.loyaltyDiscount > 0 && (
        <div className="row">
          <span className="grow">Loyalty discount</span>−{" "}
          {money(bill.loyaltyDiscount, bill.currency)}
        </div>
      )}
      <div className="row total-row">
        <b className="grow">Total</b>
        <h3>{money(bill.total, bill.currency)}</h3>
      </div>
      <p>Balance {money(bill.balanceDue, bill.currency)}</p>
      <h3>{bill.paid ? "Paid in full" : "Awaiting payment"}</h3>
      {bill.paid && (
        <p>
          Thank you for dining with us!{" "}
          {bill.loyaltyEarned > 0 &&
            "You earned " + bill.loyaltyEarned + " points."}
        </p>
      )}
      <div className="row">
        <button onClick={() => window.print()}>Print receipt</button>
        {bill.paid && (
          <button className="light" onClick={end}>
            End visit
          </button>
        )}
      </div>
    </article>
  );
}
export default function Payment({ menu, session, onMenu }) {
  const [activation, setActivation] = useState("");
  const { pending, pendingQuery, visit, active, feed, save } = session;
  if (pending) {
    const latest = pendingQuery.data || visit;
    const unavailable = [401, 404].includes(pendingQuery.error?.status);
    const ended = unavailable || ["REJECTED", "EXPIRED"].includes(latest.state);
    return (
      <article className="empty narrow-content">
        <Clock3 size={40} />
        <h2>
          {unavailable
            ? "Previous order is no longer available"
            : ended
              ? human(latest.state)
              : "Order sent to staff"}
        </h2>
        {ended ? (
          <>
            <p>Start a new order from the menu.</p>
            <button
              onClick={() => {
                save(null);
                onMenu();
              }}
            >
              Start again
            </button>
          </>
        ) : (
          <>
            {latest.confirmationCode && menu.requireOrderCode && (
              <div className="confirmation-code">{latest.confirmationCode}</div>
            )}
            <p>
              {menu.requireOrderCode
                ? "Show your confirmation code to the waiter."
                : "Your waiter will review the order. No security code is needed."}
            </p>
            <p>{pendingQuery.error?.message}</p>
          </>
        )}
        {latest.quote && (
          <section className="pending-quote" aria-label="Submitted order">
            <h3>Your submitted order</h3>
            {latest.quote.items.map((item, i) => (
              <div key={i} className="row cart-line">
                <span className="grow">
                  {item.quantity} × {item.name}
                  {item.note && <small>{item.note}</small>}
                </span>
                <b>{money(item.quantity * item.unitPrice, menu.currency)}</b>
              </div>
            ))}
            <div className="row total-row">
              <b className="grow">Subtotal</b>
              <b>{money(latest.quote.subtotal, menu.currency)}</b>
            </div>
            {!ended && (
              <p>Payment becomes available once staff approves this order.</p>
            )}
          </section>
        )}
      </article>
    );
  }
  if (!active)
    return (
      <section className="narrow-content">
        <article className="empty">
          <ReceiptText size={38} />
          <h2>No orders yet</h2>
          <p>Choose dishes and place an order to start your visit.</p>
          <button onClick={onMenu}>Browse menu</button>
        </article>
        <details className="panel">
          <summary>Already dining? Join a staff-opened table</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              session.claim(activation.trim());
            }}
          >
            <label>
              Activation code from staff
              <input
                value={activation}
                onChange={(e) => setActivation(e.target.value)}
                required
                pattern="[A-Za-z0-9_-]{22}"
              />
            </label>
            <button disabled={session.busy}>Join visit</button>
          </form>
        </details>
      </section>
    );
  if (feed.error)
    return (
      <article>
        <p role="alert">{feed.error.message}</p>
        <button onClick={() => feed.refetch()}>Retry</button>
        {[401, 404].includes(feed.error.status) && (
          <button className="light" onClick={() => save(null)}>
            Clear expired visit
          </button>
        )}
      </article>
    );
  if (!feed.data) return <p>Loading orders…</p>;
  const { orders = [], summary, requests = [], bill } = feed.data;
  if (bill)
    return (
      <section className="narrow-content">
        <Receipt
          bill={bill}
          end={() => {
            save(null);
            onMenu();
          }}
        />
      </section>
    );
  const alreadyRequested = requests.some((x) => x.type === "REQUEST_BILL");
  return (
    <section className="narrow-content">
      <div className="section-heading">
        <div>
          <h2>Orders & payment</h2>
          <p>All of your table's orders in one place.</p>
        </div>
        <span className="pill">{feed.live ? "Live" : "Updating"}</span>
      </div>
      {orders.map((o, i) => (
        <article key={o.id}>
          <div className="row">
            <h3 className="grow">Order {i + 1}</h3>
            {menu.showFoodStatus && o.status && (
              <span className="pill">{human(o.status)}</span>
            )}
          </div>
          {o.items.map((x, j) => (
            <div key={j} className="row cart-line">
              <span className="grow">
                {x.quantity} × {x.name}
              </span>
              <b>{money(x.unitPrice * x.quantity, menu.currency)}</b>
            </div>
          ))}
          <div className="row">
            <span className="grow">Subtotal</span>
            <b>{money(o.subtotal, menu.currency)}</b>
          </div>
        </article>
      ))}
      {summary && (
        <article className="row">
          <div className="grow">
            <h3>Estimated total</h3>
            <p>Including estimated tax</p>
          </div>
          <h2>{money(summary.estimatedTotal, summary.currency)}</h2>
        </article>
      )}
      <Checkout
        menu={menu}
        session={session}
        alreadyRequested={alreadyRequested}
      />
    </section>
  );
}
