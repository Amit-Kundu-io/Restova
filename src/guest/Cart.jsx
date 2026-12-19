import React, { useState } from "react";
import { ShoppingBag } from "lucide-react";
import { money } from "../api";
import { Quantity } from "./Menu";

export default function Cart({
  menu,
  cart,
  adjust,
  submit,
  busy,
  blocked,
  onMenu,
}) {
  const [note, setNote] = useState("");
  const lines = menu.items.filter((x) => cart[x.id] > 0 && x.available);
  const subtotal =
    lines.reduce((sum, x) => sum + Math.round(x.price * 100) * cart[x.id], 0) /
    100;
  return (
    <section className="narrow-content">
      <h2>Your cart</h2>
      {!lines.length ? (
        <article className="empty">
          <ShoppingBag size={40} />
          <h3>Your cart is empty</h3>
          <p>Add something delicious from the menu.</p>
          <button onClick={onMenu}>Browse menu</button>
        </article>
      ) : (
        <article className="checkout-card">
          {lines.map((x) => (
            <div key={x.id} className="row cart-line">
              <div className="grow">
                <b>{x.name}</b>
                <p>{money(x.price, menu.currency)} each</p>
              </div>
              <Quantity
                dish={x}
                qty={cart[x.id]}
                adjust={adjust}
                disabled={busy}
              />
              <b>{money(x.price * cart[x.id], menu.currency)}</b>
            </div>
          ))}
          <label>
            Kitchen note (optional)
            <textarea
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Allergies, spice level, preferences…"
            />
          </label>
          <div className="row total-row">
            <b className="grow">Subtotal</b>
            <h3>{money(subtotal, menu.currency)}</h3>
          </div>
          <p>Taxes and any discounts appear on your final bill.</p>
          {blocked && (
            <p>
              Wait for your current order approval or finish your visit first.
            </p>
          )}
          <button
            className="full"
            disabled={busy || blocked}
            onClick={() =>
              submit(
                {
                  note,
                  items: lines.map((x) => ({
                    menuItemId: x.id,
                    quantity: cart[x.id],
                  })),
                },
                () => setNote(""),
              )
            }
          >
            {busy ? "Sending…" : "Place order"}
          </button>
        </article>
      )}
    </section>
  );
}
