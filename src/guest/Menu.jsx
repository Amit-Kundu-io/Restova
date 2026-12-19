import React, { memo, useState, useMemo } from "react";
import { Search, Plus, Minus } from "lucide-react";
import { human, money } from "../api";

export const Quantity = memo(function Quantity({
  dish,
  qty,
  adjust,
  disabled,
}) {
  return (
    <div className="quantity">
      {qty > 0 && (
        <>
          <button
            type="button"
            className="light icon-button"
            disabled={disabled}
            aria-label={"Remove " + dish.name}
            onClick={() => adjust(dish.id, -1)}
          >
            <Minus size={16} />
          </button>
          <b>{qty}</b>
        </>
      )}
      <button
        type="button"
        disabled={disabled || qty >= 20}
        aria-label={"Add " + dish.name}
        onClick={() => adjust(dish.id, 1)}
      >
        <Plus size={17} />
        {qty === 0 && "Add"}
      </button>
    </div>
  );
});

export default function Menu({ menu, cart, adjust, disabled }) {
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const items = useMemo(
    () =>
      menu.items.filter(
        (x) =>
          x.available &&
          (!filter || x.categoryId === filter || x.diet === filter) &&
          (x.name + " " + (x.description || ""))
            .toLowerCase()
            .includes(search.trim().toLowerCase()),
      ),
    [menu, filter, search],
  );
  return (
    <section>
      <div className="section-heading">
        <div>
          <h2>Explore our menu</h2>
          <p>Made fresh, served at your table.</p>
        </div>
        <span className="pill">{items.length} dishes</span>
      </div>
      <label className="search">
        <Search size={20} />
        <input
          type="search"
          aria-label="Search menu"
          placeholder="Search dishes…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <nav aria-label="Menu categories" className="category-tabs">
        {[
          ["", "All dishes"],
          ...menu.categories.map((c) => [c.id, c.name]),
          ["VEG", "Vegetarian"],
          ["NON_VEG", "Non-veg"],
        ].map(([key, label]) => (
          <button
            type="button"
            className={filter === key ? "active" : "light"}
            key={key}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </nav>
      <div className="menu-grid">
        {items.map((d) => (
          <article className="dish menu-dish" key={d.id}>
            <div className="row">
              <span className={"diet " + d.diet}>● {human(d.diet)}</span>
            </div>
            <h3>{d.name}</h3>
            <p className="grow">{d.description || "Freshly prepared"}</p>
            <div className="row dish-bottom">
              <b className="grow">{money(d.price, menu.currency)}</b>
              <Quantity
                dish={d}
                qty={cart[d.id] || 0}
                adjust={adjust}
                disabled={disabled}
              />
            </div>
          </article>
        ))}
      </div>
      {!items.length && (
        <article className="empty">
          <h3>No matching dishes</h3>
          <button
            className="light"
            onClick={() => {
              setFilter("");
              setSearch("");
            }}
          >
            Clear filters
          </button>
        </article>
      )}
    </section>
  );
}
