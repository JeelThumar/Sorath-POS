"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Archive, Edit2, Plus, Tag, Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { formatINR } from "@/lib/datetime";
import type { Product, ProductCategory } from "@/lib/types";

const PRESET_IMAGES = [
  { label: "Khajur Doodh Glass", url: "/products/khajur-doodh.jpg" },
  { label: "Special Dry Fruits Doodh", url: "/products/special-khajur-doodh.jpg" },
  { label: "Thabdi Plate", url: "/products/thabdi-plate.jpg" },
  { label: "Thabdi & Dry Fruits", url: "/products/thabdi-dryfruits-bowl.jpg" },
  { label: "Dates & Dry Fruits Bowl", url: "/products/dry-fruits-dates.jpg" },
];

export default function ProductsPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [showArchived, setShowArchived] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [price, setPrice] = useState("");
  const [imageUrl, setImageUrl] = useState("/products/khajur-doodh.jpg");
  const [initialStock, setInitialStock] = useState("20");
  const [threshold, setThreshold] = useState("5");
  const [isActive, setIsActive] = useState(true);

  const [catOpen, setCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");

  const loadData = useCallback(async () => {
    const [pRes, cRes] = await Promise.all([
      fetch(`/api/products?includeArchived=${showArchived}`),
      fetch("/api/categories"),
    ]);
    const pJson = await pRes.json();
    const cJson = await cRes.json();
    setProducts(pJson.products ?? []);
    setCategories(cJson.categories ?? []);
  }, [showArchived]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openAdd() {
    setEditing(null);
    setName("");
    setCategoryId(categories[0] ? String(categories[0].id) : "");
    setPrice("");
    setImageUrl("/products/khajur-doodh.jpg");
    setInitialStock("20");
    setThreshold("5");
    setIsActive(true);
    setFormOpen(true);
  }

  function openEdit(p: Product) {
    setEditing(p);
    setName(p.name);
    setCategoryId(p.category_id ? String(p.category_id) : "");
    setPrice(String(p.selling_price));
    setImageUrl(p.image_url);
    setThreshold(String(p.low_stock_threshold));
    setIsActive(p.is_active === 1);
    setFormOpen(true);
  }

  function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    try {
      const url = editing ? `/api/products/${editing.id}` : "/api/products";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          categoryId: categoryId ? Number(categoryId) : null,
          sellingPrice: Number(price),
          imageUrl,
          initialStock: editing ? undefined : Number(initialStock),
          lowStockThreshold: Number(threshold),
          isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save product");
      showToast(editing ? "Product updated" : "Product added", "success");
      setFormOpen(false);
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Error", "error");
    }
  }

  async function toggleArchive(p: Product) {
    await fetch(`/api/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isArchived: p.is_archived === 0 }),
    });
    showToast(p.is_archived === 0 ? "Product archived" : "Product restored", "info");
    loadData();
  }

  async function toggleActive(p: Product) {
    await fetch(`/api/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: p.is_active === 0 }),
    });
    loadData();
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newCatName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create category");
      showToast("Category added", "success");
      setNewCatName("");
      setCatOpen(false);
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Error", "error");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text-primary)] tracking-[-0.3px]">
            Products & Menu
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Manage menu items, prices & categories
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setCatOpen(true)}>
            <Tag className="w-4 h-4" />
            Category
          </Button>
          <Button variant="gold" size="sm" onClick={openAdd}>
            <Plus className="w-4 h-4" />
            Add Product
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <Badge key={c.id} variant="default">
              {c.name}
            </Badge>
          ))}
        </div>
        <label className="flex items-center gap-2 text-xs text-[var(--color-text-secondary)] cursor-pointer">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
            className="accent-[var(--color-accent-default)]"
          />
          Show Archived
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {products.map((p) => (
          <div
            key={p.id}
            className={`card-minimal p-3.5 flex gap-3.5 items-center ${
              p.is_active === 0 || p.is_archived === 1 ? "opacity-60" : ""
            }`}
          >
            <img
              src={p.image_url || "/products/khajur-doodh.jpg"}
              alt={p.name}
              className="w-20 h-20 rounded-[12px] object-cover border border-[var(--color-border-hairline)] shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="font-semibold text-sm text-[var(--color-text-primary)] truncate">
                  {p.name}
                </div>
                <span className="font-semibold text-sm text-[var(--color-accent-default)] tabular-nums shrink-0">
                  {formatINR(p.selling_price)}
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {p.category_name && (
                  <Badge variant="gold">{p.category_name}</Badge>
                )}
                <Badge variant={p.is_active === 1 ? "success" : "danger"}>
                  {p.is_active === 1 ? "Active" : "Disabled"}
                </Badge>
                <Badge variant="default">Stock: {p.current_stock}</Badge>
              </div>
              <div className="flex items-center gap-1.5 pt-1">
                <Button size="sm" variant="secondary" onClick={() => openEdit(p)}>
                  <Edit2 className="w-3 h-3" /> Edit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => toggleActive(p)}
                >
                  {p.is_active === 1 ? "Disable" : "Enable"}
                </Button>
                <button
                  type="button"
                  onClick={() => toggleArchive(p)}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-status-expense)] hover:bg-[#fdecec] cursor-pointer"
                  title={p.is_archived ? "Unarchive" : "Archive"}
                >
                  <Archive className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Edit Product" : "Add New Product"}
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              Product Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                Selling Price (₹) *
              </label>
              <input
                type="number"
                min="0"
                step="1"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-base font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                Category
              </label>
              <Select
                value={categoryId}
                onChange={setCategoryId}
                options={[
                  { value: "", label: "Uncategorized" },
                  ...categories.map((c) => ({
                    value: String(c.id),
                    label: c.name,
                  })),
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {!editing && (
              <div>
                <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                  Opening Stock
                </label>
                <input
                  type="number"
                  min="0"
                  value={initialStock}
                  onChange={(e) => setInitialStock(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-sm font-semibold tabular-nums"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                Low-Stock Alert Threshold
              </label>
              <input
                type="number"
                min="0"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-sm font-semibold tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
              Product Image
            </label>
            <div className="flex items-center gap-3">
              <img
                src={imageUrl}
                alt="Preview"
                className="w-14 h-14 rounded-[12px] object-cover border border-[var(--color-border-hairline)]"
              />
              <div className="flex-1 space-y-2">
                <Select
                  value={
                    PRESET_IMAGES.some((pi) => pi.url === imageUrl) ? imageUrl : ""
                  }
                  onChange={(v) => {
                    if (v) setImageUrl(v);
                  }}
                  placeholder="Choose SORATH Preset Image..."
                  options={PRESET_IMAGES.map((pi) => ({
                    value: pi.url,
                    label: pi.label,
                  }))}
                />
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-accent-default)] cursor-pointer hover:underline">
                  <Upload className="w-3.5 h-3.5" />
                  Or upload custom photo
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[var(--color-text-primary)] cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="accent-[var(--color-accent-default)]"
            />
            Active on POS Menu
          </label>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormOpen(false)}
              fullWidth
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" fullWidth>
              Save Product
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={catOpen}
        onClose={() => setCatOpen(false)}
        title="Add Product Category"
      >
        <form onSubmit={handleAddCategory} className="space-y-4">
          <input
            type="text"
            required
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="e.g. Seasonal Specials"
            className="w-full px-3.5 py-2.5 rounded-[12px] bg-white border border-[var(--color-border-hairline)] text-sm"
          />
          <Button type="submit" variant="primary" fullWidth>
            Create Category
          </Button>
        </form>
      </Modal>
    </div>
  );
}
