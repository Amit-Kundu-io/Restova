import React, { useState } from "react";
import { Coffee } from "lucide-react";
import { Quantity } from "../Menu";
import { human, money } from "../../api";

export default function CafeMenu({ menu, cart, adjust, disabled }) {
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const dishes = menu.items.filter(
    (d) =>
      d.available &&
      (!category || category === d.categoryId) &&
      (d.name + " " + (d.description || ""))
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <section className="cafe-menu">
      <aside className="cafe-categories">
        <h2>
          <Coffee size={22} /> Menu
        </h2>
        <button
          className={category === "" ? "active" : "light"}
          onClick={() => setCategory("")}
        >
          Everything
        </button>
        {menu.categories.map((c) => (
          <button
            key={c.id}
            className={category === c.id ? "active" : "light"}
            onClick={() => setCategory(c.id)}
          >
            {c.name}
          </button>
        ))}
      </aside>
      <div className="cafe-content">
        <h2>
          {menu.categories.find((c) => c.id === category)?.name ||
            "Find your favourite"}
        </h2>
        <input
          type="search"
          aria-label="Search dishes"
          placeholder="Search the menu"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="cafe-dishes">
          {dishes.map((d) => (
            <article className="cafe-dish" key={d.id}>
              <div>
                <small>{human(d.diet)}</small>
                <h3>{d.name}</h3>
                <p>{d.description}</p>
              </div>
              <div className="cafe-price">
                <b>{money(d.price, menu.currency)}</b>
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
        {!dishes.length && <p>No matching dishes.</p>}
      </div>
    </section>
  );
}
