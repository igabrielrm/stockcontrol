"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

export interface PublicCatalogCategory {
  id: string;
  name: string;
  description: string | null;
}

export interface PublicCatalogProduct {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  minStock: number;
  categoryId: string;
  categoryName: string;
  updatedAt: string;
}

interface CatalogExplorerProps {
  products: PublicCatalogProduct[];
  categories: PublicCatalogCategory[];
  generatedAt: string;
  catalogUnavailable: boolean;
}

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD"
});

type AvailabilityFilter = "ALL" | "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";

export function CatalogExplorer({
  products,
  categories,
  generatedAt,
  catalogUnavailable
}: CatalogExplorerProps) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [availability, setAvailability] = useState<AvailabilityFilter>("ALL");

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((product) => {
      if (selectedCategory !== "ALL" && product.categoryId !== selectedCategory) {
        return false;
      }
      if (availability === "IN_STOCK" && product.stock <= product.minStock) {
        return false;
      }
      if (
        availability === "LOW_STOCK" &&
        !(product.stock > 0 && product.stock <= product.minStock)
      ) {
        return false;
      }
      if (availability === "OUT_OF_STOCK" && product.stock !== 0) {
        return false;
      }
      if (!query) return true;
      return (
        product.name.toLowerCase().includes(query) ||
        product.sku.toLowerCase().includes(query) ||
        (product.description ?? "").toLowerCase().includes(query) ||
        product.categoryName.toLowerCase().includes(query)
      );
    });
  }, [availability, products, search, selectedCategory]);

  function resetFilters() {
    setSearch("");
    setSelectedCategory("ALL");
    setAvailability("ALL");
  }

  return (
    <section className="content-grid" aria-label="Public catalog explorer">
      <Card
        title="Jamstack client filter over ISR snapshot"
        action={<Badge variant="info">Client hydration · 0 API roundtrips</Badge>}
      >
        <div className="catalog-filters">
          <Input
            label="Search catalog"
            name="catalog-search"
            placeholder="Search by SKU, name, or description"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Select
            label="Category"
            name="catalog-category"
            value={selectedCategory}
            onChange={(event) => setSelectedCategory(event.target.value)}
          >
            <option value="ALL">All categories ({categories.length})</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
          <Select
            label="Availability"
            name="catalog-availability"
            value={availability}
            onChange={(event) => setAvailability(event.target.value as AvailabilityFilter)}
          >
            <option value="ALL">All statuses</option>
            <option value="IN_STOCK">In stock</option>
            <option value="LOW_STOCK">Low stock</option>
            <option value="OUT_OF_STOCK">Out of stock</option>
          </Select>
        </div>
        <div className="page-actions" style={{ marginTop: 14, alignItems: "center", justifyContent: "space-between" }}>
          <p className="page-description" style={{ margin: 0 }}>
            Showing {filteredProducts.length} of {products.length} published products · Snapshot generated{" "}
            <code>{generatedAt}</code>
          </p>
          {(search || selectedCategory !== "ALL" || availability !== "ALL") && (
            <Button type="button" variant="secondary" onClick={resetFilters}>
              Clear filters
            </Button>
          )}
        </div>
      </Card>

      {catalogUnavailable ? (
        <Card title="Catalog database unavailable">
          <p className="empty-state">
            The read-only catalog source could not be reached when this ISR snapshot was generated.
            No fallback sample records are fabricated as persisted inventory. Configure{" "}
            <code>DATABASE_URL</code> and run Prisma migrations to publish live catalog products.
          </p>
        </Card>
      ) : filteredProducts.length === 0 ? (
        <Card title="No matching products">
          <p className="empty-state">
            {products.length === 0
              ? "No products have been seeded or created in the database yet."
              : "No catalog items match your current search or filter criteria."}
          </p>
        </Card>
      ) : (
        <div className="demo-grid" aria-label="Catalog product cards">
          {filteredProducts.map((product) => {
            const status =
              product.stock === 0
                ? { label: "Out of stock", variant: "danger" as const }
                : product.stock <= product.minStock
                  ? { label: "Low stock", variant: "warning" as const }
                  : { label: "In stock", variant: "success" as const };

            return (
              <Card
                key={product.id}
                title={product.name}
                action={<Badge variant={status.variant}>{status.label}</Badge>}
              >
                <div style={{ display: "grid", gap: 10 }}>
                  <div className="page-actions" style={{ justifyContent: "space-between", alignItems: "center" }}>
                    <code>{product.sku}</code>
                    <Badge variant="default">{product.categoryName}</Badge>
                  </div>
                  <p className="page-description" style={{ margin: 0 }}>
                    {product.description || "No public product description provided."}
                  </p>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "baseline",
                      paddingTop: 8,
                      borderTop: "1px solid var(--border)"
                    }}
                  >
                    <strong style={{ fontSize: 20 }}>{currency.format(product.price)}</strong>
                    <span className="page-description" style={{ margin: 0 }}>
                      {product.stock} available
                    </span>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
