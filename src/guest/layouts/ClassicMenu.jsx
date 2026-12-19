import React, { useState } from "react";
import { Quantity } from "../Menu";
import { human, money } from "../../api";

export default function ClassicMenu({ menu, cart, adjust, disabled }) {
  const [search, setSearch] = useState("");
  const items = menu.items.filter(
    (x) =>
      x.available &&
      (x.name + " " + (x.description || ""))
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
  const categories = [...menu.categories, { id: null, name: "Other dishes" }];
  return (
    <section className="classic-menu">
      <div className="classic-title">
        <h2>À la carte</h2>
        <p>{menu.restaurantName}</p>
      </div>
      <input
        type="search"
        aria-label="Search dishes"
        placeholder="Find a dish"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <nav aria-label="Jump to category" className="classic-jump">
        {categories
          .filter((c) =>
            items.some((d) =>
              c.id === null
                ? !menu.categories.some((k) => k.id === d.categoryId)
                : d.categoryId === c.id,
            ),
          )
          .map((c, i) => (
            <a key={c.id || "other"} href={"#category-" + (c.id || "other")}>
              {c.name}
            </a>
          ))}
      </nav>
      {categories.map((c) => {
        const dishes = items.filter((d) =>
          c.id === null
            ? !menu.categories.some((k) => k.id === d.categoryId)
            : d.categoryId === c.id,
        );
        return (
          dishes.length > 0 && (
            <section
              className="classic-category"
              key={c.id || "other"}
              id={"category-" + (c.id || "other")}
            >
              <h3>{c.name}</h3>
              {dishes.map((d) => (
                <div key={d.id} className="classic-dish">
                  <div>
                    <h4>{d.name}</h4>
                    <p>{d.description}</p>
                    <small>{human(d.diet)}</small>
                  </div>
                  <div className="classic-actions">
                    <b>{money(d.price, menu.currency)}</b>
                    <Quantity
                      dish={d}
                      qty={cart[d.id] || 0}
                      adjust={adjust}
                      disabled={disabled}
                    />
                  </div>
                </div>
              ))}
            </section>
          )
        );
      })}
      {!items.length && <p>No matching dishes.</p>}
    </section>
  );
}
