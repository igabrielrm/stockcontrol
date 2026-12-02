"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

// TODO: Member 2 - Implement the responsive product CRUD with search, category filters, pagination, and React Hook Form.

const productSchema = z.object({
  sku: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(160),
  price: z.coerce.number().nonnegative(),
  stock: z.coerce.number().int().nonnegative(),
  minStock: z.coerce.number().int().nonnegative(),
  categoryId: z.string().trim().min(1)
});

type ProductFormValues = z.infer<typeof productSchema>;
interface Product {
  id: string;
  sku: string;
  name: string;
  price: string | number;
  stock: number;
  minStock: number;
  categoryId: string;
}
interface ProductList {
  data: Product[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

async function loadProducts(page: number, search: string, categoryId: string) {
  const params = new URLSearchParams({ page: String(page), pageSize: "10" });
  if (search) params.set("search", search);
  if (categoryId) params.set("categoryId", categoryId);
  const response = await fetch(`/api/products?${params}`);
  const payload: unknown = await response.json();
  if (!response.ok) {
    throw new Error("The product API is not ready yet. See the Member 3 TODO.");
  }
  const result = z.object({
    data: z.array(z.object({
      id: z.string(),
      sku: z.string(),
      name: z.string(),
      price: z.union([z.string(), z.number()]),
      stock: z.number(),
      minStock: z.number(),
      categoryId: z.string()
    })),
    meta: z.object({ page: z.number(), pageSize: z.number(), total: z.number(), totalPages: z.number() })
  }).safeParse(payload);
  if (!result.success) throw new Error("The product API returned an invalid response.");
  return result.data as ProductList;
}

export default function DashboardProductsPage() {
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [page, setPage] = useState(1);
  const [formMessage, setFormMessage] = useState("");
  const queryClient = useQueryClient();
  const productsQuery = useQuery({
    queryKey: ["products", page, search, categoryId],
    queryFn: () => loadProducts(page, search, categoryId)
  });
  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: { sku: "", name: "", price: 0, stock: 0, minStock: 0, categoryId: "" }
  });
  const createProduct = useMutation({
    mutationFn: async (values: ProductFormValues) => {
      const response = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values)
      });
      if (!response.ok) throw new Error("The product API is not ready yet. See the Member 3 TODO.");
      return response.json();
    },
    onSuccess: async () => {
      setFormMessage("Product created.");
      form.reset();
      await queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error) => setFormMessage(error.message)
  });

  return (
    <main className="page-content">
      <header className="page-heading">
        <div>
          <h1>Products</h1>
          <p className="page-description">Search, filter, review, and create inventory items.</p>
        </div>
      </header>
      <section className="content-grid">
        <Card title="Product list">
          <div className="page-actions">
            <Input aria-label="Search products" placeholder="Search by SKU or name" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
            <Input aria-label="Filter by category ID" placeholder="Category ID" value={categoryId} onChange={(event) => { setCategoryId(event.target.value); setPage(1); }} />
          </div>
          {productsQuery.isPending && <p className="empty-state">Loading products…</p>}
          {productsQuery.isError && <p className="error-state" role="alert">{productsQuery.error.message}</p>}
          {productsQuery.data && (
            <>
              {productsQuery.data.data.length === 0 ? (
                <p className="empty-state">No products match these filters.</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>SKU</th><th>Name</th><th>Price</th><th>Stock</th><th>Availability</th></tr></thead>
                    <tbody>{productsQuery.data.data.map((product) => (
                      <tr key={product.id}>
                        <td>{product.sku}</td><td>{product.name}</td>
                        <td>${Number(product.price).toFixed(2)}</td><td>{product.stock}</td>
                        <td><Badge variant={product.stock <= product.minStock ? "warning" : "success"}>{product.stock <= product.minStock ? "Low stock" : "In stock"}</Badge></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              )}
              <div className="page-actions" style={{ marginTop: 16 }}>
                <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button>
                <span>Page {productsQuery.data.meta.page} of {Math.max(productsQuery.data.meta.totalPages, 1)}</span>
                <Button variant="secondary" disabled={page >= productsQuery.data.meta.totalPages} onClick={() => setPage((value) => value + 1)}>Next</Button>
              </div>
            </>
          )}
        </Card>
        <Card title="Create product">
          <form className="form-grid" onSubmit={form.handleSubmit((values) => createProduct.mutate(values))}>
            <Input label="SKU" {...form.register("sku")} error={form.formState.errors.sku?.message} />
            <Input label="Product name" {...form.register("name")} error={form.formState.errors.name?.message} />
            <Input label="Price" type="number" step="0.01" min="0" {...form.register("price")} error={form.formState.errors.price?.message} />
            <Input label="Initial stock" type="number" min="0" {...form.register("stock")} error={form.formState.errors.stock?.message} />
            <Input label="Minimum stock" type="number" min="0" {...form.register("minStock")} error={form.formState.errors.minStock?.message} />
            <Input label="Category ID" {...form.register("categoryId")} error={form.formState.errors.categoryId?.message} />
            <Button type="submit" disabled={createProduct.isPending}>{createProduct.isPending ? "Saving…" : "Create product"}</Button>
            {formMessage && <p className={createProduct.isError ? "form-error" : "form-success"} role="status">{formMessage}</p>}
          </form>
        </Card>
      </section>
    </main>
  );
}
