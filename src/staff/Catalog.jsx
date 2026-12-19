import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAction, money } from "../api";

function CategoryForm({ category, save, categories }) {
  const { busy, error, run } = useAction();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        run(() =>
          save(
            "categories" + (category ? "/" + category.id : ""),
            {
              name: f.get("name"),
              sortOrder: Number(f.get("sortOrder")),
              active: f.has("active"),
            },
            category ? "PUT" : "POST",
          ),
        );
      }}
    >
      <label>
        Name
        <input
          name="name"
          required
          maxLength={80}
          defaultValue={category?.name}
        />
      </label>
      <label>
        Display order
        <input
          name="sortOrder"
          type="number"
          min="0"
          required
          defaultValue={category?.sortOrder ?? categories.length}
        />
      </label>
      <label className="check-row">
        <input
          type="checkbox"
          name="active"
          defaultChecked={category?.active ?? true}
        />
        Visible on menu
      </label>
      <button disabled={busy}>
        {category ? "Save category" : "Add category"}
      </button>
      <p role="alert">{error}</p>
    </form>
  );
}
function DishForm({ item, categories, save }) {
  const { busy, error, run } = useAction();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget,
          f = new FormData(form);
        run(async () => {
          await save(
            "items" + (item ? "/" + item.id : ""),
            {
              name: f.get("name"),
              description: f.get("description"),
              categoryId: f.get("categoryId"),
              diet: f.get("diet"),
              price: Number(f.get("price")),
              available: f.has("available"),
            },
            item ? "PUT" : "POST",
          );
          if (!item) form.reset();
        });
      }}
    >
      <label>
        Dish name
        <input name="name" required defaultValue={item?.name} />
      </label>
      <label>
        Category
        <select
          name="categoryId"
          required
          defaultValue={item?.categoryId || ""}
        >
          <option value="">Choose category</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Description
        <textarea name="description" defaultValue={item?.description || ""} />
      </label>
      <div className="form-grid">
        <label>
          Diet
          <select name="diet" defaultValue={item?.diet || "VEG"}>
            {["VEG", "NON_VEG", "VEGAN", "EGG"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Price
          <input
            name="price"
            type="number"
            required
            min=".01"
            step=".01"
            defaultValue={item?.price}
          />
        </label>
      </div>
      <label className="check-row">
        <input
          name="available"
          type="checkbox"
          defaultChecked={item?.available ?? true}
        />
        Available for ordering
      </label>
      <button disabled={busy}>{item ? "Save dish" : "Add dish"}</button>
      <p role="alert">{error}</p>
    </form>
  );
}
export default function Catalog({ call, tenant }) {
  const q = useQuery({
    queryKey: ["catalog", tenant],
    queryFn: () =>
      Promise.all(["categories", "items"].map((x) => call("/staff/menu/" + x))),
  });
  const [categories, items] = q.data || [[], []];
  const [search, setSearch] = useState("");
  async function save(path, data, method) {
    await call("/staff/menu/" + path, method, data);
    await q.refetch();
  }
  return (
    <section>
      <h2>Menu management</h2>
      <p role="alert">{q.error?.message}</p>
      <div className="settings-grid">
        <article>
          <h3>Categories</h3>
          <details>
            <summary>Add category</summary>
            <CategoryForm categories={categories} save={save} />
          </details>
          {categories.map((c) => (
            <details className="line" key={c.id}>
              <summary>
                {c.name} · {c.active ? "Active" : "Hidden"}
              </summary>
              <CategoryForm category={c} categories={categories} save={save} />
            </details>
          ))}
        </article>
        <article>
          <h3>Add a dish</h3>
          <DishForm categories={categories} save={save} />
        </article>
      </div>
      <label>
        Find a dish
        <input
          placeholder="Search menu"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <div className="cards">
        {items
          .filter((x) => x.name.toLowerCase().includes(search.toLowerCase()))
          .map((item) => (
            <article key={item.id}>
              <div className="row">
                <h3 className="grow">{item.name}</h3>
                <span className="pill">
                  {item.available ? "Available" : "Sold out"}
                </span>
              </div>
              <p>{item.description}</p>
              <b>{item.price}</b>
              <details>
                <summary>Edit dish</summary>
                <DishForm item={item} categories={categories} save={save} />
              </details>
            </article>
          ))}
      </div>
    </section>
  );
}
