"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api } from "../../lib/api";
import Button from "../../components/Button";
import Navbar from "../../components/Navbar";
const EMPTY_FORM = {
  id: null,
  text: "",
  category_id: "",
  image_url: "",
  hint: "",
  tags: "", // comma-separated in the UI, split into tag_names on submit
};

export default function Dashboard() {
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [filterCategory, setFilterCategory] = useState("");
  const [search, setSearch] = useState("");

  const [form, setForm] = useState(EMPTY_FORM);
  const [newCategoryMode, setNewCategoryMode] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isEditing = form.id !== null;

  async function loadAll() {
    setLoading(true);
    setError("");
    try {
      const [cats, itemList] = await Promise.all([
        api.listCategories(),
        api.listItems({ category: filterCategory, search }),
      ]);
      setCategories(cats);
      setItems(itemList);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      api
        .listItems({ category: filterCategory, search })
        .then(setItems)
        .catch((err) => setError(err.message));
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterCategory, search]);

  function startEdit(item) {
    setForm({
      id: item.id,
      text: item.text,
      category_id: String(item.category.id),
      image_url: item.image_url || "",
      hint: item.hint || "",
      tags: item.tags.map((t) => t.name).join(", "),
    });
    setNewCategoryMode(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetForm() {
    setForm(EMPTY_FORM);
    setNewCategoryMode(false);
    setNewCategoryName("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setNotice("");

    if (!form.text.trim()) {
      setError("Character name is required.");
      return;
    }

    setSubmitting(true);
    try {
      let categoryId = form.category_id;

      if (newCategoryMode) {
        if (!newCategoryName.trim()) {
          setError("Enter a name for the new category.");
          setSubmitting(false);
          return;
        }
        const created = await api.createCategory({ name: newCategoryName.trim() });
        categoryId = created.id;
      }

      if (!categoryId) {
        setError("Please choose a category.");
        setSubmitting(false);
        return;
      }

      const tagNames = form.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const payload = {
        text: form.text.trim(),
        category_id: Number(categoryId),
        image_url: form.image_url.trim(),
        hint: form.hint.trim(),
        tag_names: tagNames,
      };

      if (isEditing) {
        await api.updateItem(form.id, payload);
        setNotice(`Updated "${payload.text}".`);
      } else {
        await api.createItem(payload);
        setNotice(`Added "${payload.text}".`);
      }

      resetForm();
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(item) {
    if (!confirm(`Delete "${item.text}"? This can't be undone.`)) return;
    setError("");
    try {
      await api.deleteItem(item.id);
      setNotice(`Deleted "${item.text}".`);
      if (form.id === item.id) resetForm();
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  const groupedByCategory = useMemo(() => {
    const groups = {};
    for (const item of items) {
      const key = item.category.name;
      if (!groups[key]) groups[key] = { icon: item.category.icon, items: [] };
      groups[key].items.push(item);
    }
    return groups;
  }, [items]);

  return (
    <>

     <Navbar />
     <main className="mx-auto min-h-screen max-w-6xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <span className="font-mono text-xs uppercase tracking-[0.3em] text-teal">
            content manager
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-ink">Character Dashboard</h1>
        </div>
        <Link href="/" className="text-xs text-muted hover:text-ink">
          ← back to game
        </Link>
      </div>

      <div className="mb-6 rounded-lg border border-amber/30 bg-amber/5 px-4 py-2 text-xs text-amber">
        This dashboard has no login — anyone with the URL can add, edit, or
        delete characters. Fine for local/private use; put it behind
        infrastructure-level auth (reverse proxy, VPN, etc.) before deploying
        it somewhere public.
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-danger/50 bg-danger/10 px-4 py-2 text-sm text-danger">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-4 rounded-lg border border-teal/40 bg-teal/10 px-4 py-2 text-sm text-teal">
          {notice}
        </div>
      )}

      <form onSubmit={handleSubmit} className="name-tag mb-8 px-6 py-6">
        <h2 className="font-display text-lg font-semibold text-ink">
          {isEditing ? `Edit "${form.text}"` : "Add a Character"}
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-xs text-muted">
            Name
            <input
              value={form.text}
              onChange={(e) => setForm((f) => ({ ...f, text: e.target.value }))}
              maxLength={150}
              placeholder="e.g. Cleopatra"
              required
              className={inputClasses}
            />
          </label>

          <div className="block text-xs text-muted">
            Category
            {!newCategoryMode ? (
              <div className="mt-1.5 flex gap-2">
                <select
                  value={form.category_id}
                  onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value }))}
                  className={inputClasses}
                >
                  <option value="">Choose a category…</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setNewCategoryMode(true)}
                  className="whitespace-nowrap rounded-lg border border-border bg-panel-alt px-3 text-xs text-muted hover:border-teal hover:text-teal"
                >
                  + New
                </button>
              </div>
            ) : (
              <div className="mt-1.5 flex gap-2">
                <input
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="New category name"
                  className={inputClasses}
                />
                <button
                  type="button"
                  onClick={() => setNewCategoryMode(false)}
                  className="whitespace-nowrap rounded-lg border border-border bg-panel-alt px-3 text-xs text-muted hover:text-ink"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          <label className="block text-xs text-muted sm:col-span-2">
            Image URL (a hyperlink — leave blank to auto-generate a placeholder)
            <input
              value={form.image_url}
              onChange={(e) => setForm((f) => ({ ...f, image_url: e.target.value }))}
              placeholder="https://…"
              className={inputClasses}
            />
          </label>

          <label className="block text-xs text-muted sm:col-span-2">
            Tags (comma-separated — used for cross-category hints)
            <input
              value={form.tags}
              onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
              placeholder="Real, Historical, Person"
              className={inputClasses}
            />
          </label>

          <label className="block text-xs text-muted sm:col-span-2">
            Extra note (optional, not shown to players)
            <input
              value={form.hint}
              onChange={(e) => setForm((f) => ({ ...f, hint: e.target.value }))}
              placeholder="Internal note for whoever curates the pool"
              className={inputClasses}
            />
          </label>
        </div>

        {(form.image_url || form.text) && (
          <div className="mt-4 flex items-center gap-3">
            <span className="text-[10px] uppercase tracking-wide text-muted">preview</span>
            <ImageThumb
              src={form.image_url || undefined}
              fallbackText={form.text}
              size="h-16 w-16"
            />
          </div>
        )}

        <div className="mt-5 flex gap-3">
          <Button type="submit" disabled={submitting}>
            {submitting ? "Saving…" : isEditing ? "Save Changes" : "Add Character"}
          </Button>
          {isEditing && (
            <Button type="button" variant="ghost" onClick={resetForm}>
              Cancel edit
            </Button>
          )}
        </div>
      </form>

      <div className="mb-4 flex flex-wrap gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search characters…"
          className={`${inputClasses} sm:w-64`}
        />
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className={`${inputClasses} sm:w-56`}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.icon} {c.name} ({c.item_count})
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted">No characters found.</p>
      ) : (
        <div className="space-y-8">
          {Object.entries(groupedByCategory).map(([categoryName, group]) => (
            <div key={categoryName}>
              <h3 className="mb-3 font-display text-sm font-semibold text-muted">
                {group.icon} {categoryName} ({group.items.length})
              </h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {group.items.map((item) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    onEdit={() => startEdit(item)}
                    onDelete={() => handleDelete(item)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
    </>
  );
}

function ItemCard({ item, onEdit, onDelete }) {
  return (
    <div className="name-tag overflow-hidden">
      <div className="aspect-square w-full bg-panel-alt">
        <ImageThumb src={item.image_url} fallbackText={item.text} size="h-full w-full" square />
      </div>
      <div className="px-3 py-2.5">
        <p className="truncate font-display text-xs font-semibold text-ink" title={item.text}>
          {item.text}
        </p>
        {item.tags.length > 0 && (
          <p className="mt-1 truncate text-[10px] text-muted" title={item.tags.map((t) => t.name).join(", ")}>
            {item.tags.map((t) => t.name).join(", ")}
          </p>
        )}
        <div className="mt-2 flex gap-1.5">
          <button
            onClick={onEdit}
            className="flex-1 rounded-md border border-border bg-panel-alt py-1 text-[10px] text-muted hover:border-teal hover:text-teal"
          >
            Edit
          </button>
          <button
            onClick={onDelete}
            className="flex-1 rounded-md border border-danger/40 py-1 text-[10px] text-danger hover:bg-danger/10"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

function ImageThumb({ src, fallbackText, size, square }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div
        className={`flex ${size} items-center justify-center ${
          square ? "" : "rounded-lg"
        } bg-panel-alt text-center text-[10px] text-muted`}
      >
        {fallbackText || "no image"}
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={fallbackText || "preview"}
      className={`${size} ${square ? "" : "rounded-lg"} object-cover`}
      onError={() => setFailed(true)}
    />
  );
}

const inputClasses =
  "mt-1.5 w-full rounded-lg border border-border bg-panel-alt px-3 py-2.5 text-sm text-ink outline-none focus:border-amber";