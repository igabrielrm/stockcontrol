"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Toast } from "@/components/ui/toast";
import { readApiError } from "@/lib/client/api-error";
import { useAuthStore } from "@/store/auth-store";

const productSchema = z.object({
  sku: z.string().trim().min(2, "SKU must be at least 2 characters.").max(64),
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(120),
  description: z.string().trim().max(1000).optional(),
  price: z.coerce.number().finite().min(0, "Price cannot be negative.").max(99999999.99),
  stock: z.coerce.number().int().min(0, "Stock cannot be negative."),
  minStock: z.coerce.number().int().min(0, "Minimum stock cannot be negative."),
  categoryId: z.string().trim().min(1, "Select or enter a category.")
});

const editProductSchema = productSchema.omit({ stock: true });

const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name must be at least 2 characters.").max(80),
  description: z.string().trim().max(500).optional()
});

type ProductFormValues = z.infer<typeof productSchema>;
type EditProductFormValues = z.infer<typeof editProductSchema>;
type CategoryFormValues = z.infer<typeof categorySchema>;

interface Category {
  id: string;
  name: string;
  description: string | null;
  _count?: { products: number };
}

interface Product {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  minStock: number;
  categoryId: string;
  category?: { id: string; name: string };
}

interface ProductList {
  data: Product[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD"
});

const apiCategorySchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable().optional().default(null),
  _count: z.object({ products: z.number() }).optional()
});

const apiProductSchema = z.object({
  id: z.string(),
  sku: z.string(),
  name: z.string(),
  description: z.string().nullable().optional().default(null),
  price: z.union([z.string(), z.number()]).transform((val) => Number(val)),
  stock: z.number(),
  minStock: z.number(),
  categoryId: z.string(),
  category: z.object({ id: z.string(), name: z.string() }).optional()
});

async function loadProducts(page: number, search: string, categoryId: string): Promise<ProductList> {
  const params = new URLSearchParams({ page: String(page), pageSize: "10" });
  if (search.trim()) params.set("search", search.trim());
  if (categoryId) params.set("categoryId", categoryId);

  const response = await fetch(`/api/products?${params}`, { cache: "no-store" });
  if (!response.ok) {
    throw await readApiError(response, "Unable to load products.");
  }

  const payload: unknown = await response.json();
  const parsed = z
    .object({
      data: z.array(apiProductSchema),
      meta: z.object({
        page: z.number(),
        pageSize: z.number(),
        total: z.number(),
        totalPages: z.number()
      })
    })
    .safeParse(payload);

  if (!parsed.success) {
    throw new Error("The product API returned an unexpected response format.");
  }

  return parsed.data;
}

async function loadCategories(): Promise<Category[]> {
  const response = await fetch("/api/categories?page=1&pageSize=100", {
    cache: "no-store"
  });
  if (!response.ok) {
    throw await readApiError(response, "Unable to load categories.");
  }

  const payload: unknown = await response.json();
  const parsed = z.object({ data: z.array(apiCategorySchema) }).safeParse(payload);
  if (!parsed.success) {
    throw new Error("The category API returned an unexpected response format.");
  }

  return parsed.data.data;
}

export default function DashboardProductsPage() {
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === "ADMIN";
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [page, setPage] = useState(1);
  const [feedback, setFeedback] = useState<{ variant: "success" | "error" | "info"; text: string } | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: loadCategories,
    retry: false
  });

  const productsQuery = useQuery({
    queryKey: ["products", page, search, categoryId],
    queryFn: () => loadProducts(page, search, categoryId),
    retry: false
  });

  const createForm = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      sku: "",
      name: "",
      description: "",
      price: 0,
      stock: 0,
      minStock: 0,
      categoryId: ""
    }
  });

  const editForm = useForm<EditProductFormValues>({
    resolver: zodResolver(editProductSchema),
    defaultValues: {
      sku: "",
      name: "",
      description: "",
      price: 0,
      minStock: 0,
      categoryId: ""
    }
  });

  const categoryForm = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: "", description: "" }
  });

  const createProduct = useMutation({
    mutationFn: async (values: ProductFormValues) => {
      const response = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          description: values.description?.trim() || null
        })
      });
      if (!response.ok) {
        throw await readApiError(response, "Unable to create product.");
      }
      return response.json();
    },
    onSuccess: async () => {
      setFeedback({ variant: "success", text: "Product created successfully." });
      createForm.reset({
        sku: "",
        name: "",
        description: "",
        price: 0,
        stock: 0,
        minStock: 0,
        categoryId: ""
      });
      await queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error) => {
      setFeedback({ variant: "error", text: error.message });
    }
  });

  const updateProduct = useMutation({
    mutationFn: async ({ id, values }: { id: string; values: EditProductFormValues }) => {
      const response = await fetch(`/api/products/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          description: values.description?.trim() || null
        })
      });
      if (!response.ok) {
        throw await readApiError(response, "Unable to update product.");
      }
      return response.json();
    },
    onSuccess: async () => {
      setFeedback({ variant: "success", text: "Product updated successfully." });
      setEditingProduct(null);
      await queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error) => {
      setFeedback({ variant: "error", text: error.message });
    }
  });

  const deleteProduct = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/products/${encodeURIComponent(id)}`, {
        method: "DELETE"
      });
      if (!response.ok) {
        throw await readApiError(response, "Unable to delete product.");
      }
    },
    onSuccess: async () => {
      setFeedback({ variant: "success", text: "Product deleted from catalog." });
      setDeletingProduct(null);
      await queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error) => {
      setFeedback({ variant: "error", text: error.message });
    }
  });

  const createCategory = useMutation({
    mutationFn: async (values: CategoryFormValues) => {
      const response = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.name.trim(),
          description: values.description?.trim() || null
        })
      });
      if (!response.ok) {
        throw await readApiError(response, "Unable to create category.");
      }
      return response.json() as Promise<{ data?: Category }>;
    },
    onSuccess: async (payload) => {
      setFeedback({ variant: "success", text: "Category created successfully." });
      categoryForm.reset({ name: "", description: "" });
      setCategoryModalOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      if (payload?.data?.id) {
        createForm.setValue("categoryId", payload.data.id, { shouldValidate: true });
      }
    },
    onError: (error) => {
      setFeedback({ variant: "error", text: error.message });
    }
  });

  function openEditModal(product: Product) {
    setEditingProduct(product);
    editForm.reset({
      sku: product.sku,
      name: product.name,
      description: product.description ?? "",
      price: product.price,
      minStock: product.minStock,
      categoryId: product.categoryId
    });
  }

  const categories = categoriesQuery.data ?? [];
  const hasCategoriesSelect = categoriesQuery.isSuccess && categories.length > 0;

  return (
    <main className="page-content">
      <header className="page-heading">
        <div>
          <div className="page-actions" style={{ marginBottom: 8 }}>
            <Badge variant="info">CSR · TanStack Query + React Hook Form</Badge>
            <Badge variant={isAdmin ? "success" : "default"}>
              {isAdmin ? "ADMIN write access" : "OPERATOR read-only"}
            </Badge>
          </div>
          <h1>Products</h1>
          <p className="page-description">
            Search, filter by category, paginate, and manage inventory items via REST APIs.
          </p>
        </div>
        <div className="page-actions">
          {isAdmin && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCategoryModalOpen(true)}
            >
              New category
            </Button>
          )}
          <Link className="ui-button ui-button--secondary" href="/dashboard/movements">
            Record movement
          </Link>
        </div>
      </header>

      {feedback && (
        <Toast variant={feedback.variant} className="dashboard-alert" style={{ marginTop: 16 }}>
          {feedback.text}
        </Toast>
      )}

      <section className="content-grid split-grid">
        <Card
          title="Product catalog"
          action={
            productsQuery.data ? (
              <Badge variant="default">{productsQuery.data.meta.total} total</Badge>
            ) : undefined
          }
        >
          <div className="catalog-filters" style={{ marginBottom: 16 }}>
            <Input
              label="Search"
              name="product-search"
              placeholder="Search by SKU or name"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
            {categoriesQuery.isSuccess ? (
              <Select
                label="Category filter"
                name="product-category-filter"
                value={categoryId}
                onChange={(event) => {
                  setCategoryId(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All categories ({categories.length})</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            ) : (
              <Input
                label="Category ID filter"
                name="product-category-id-filter"
                placeholder="Optional category ID"
                value={categoryId}
                onChange={(event) => {
                  setCategoryId(event.target.value);
                  setPage(1);
                }}
              />
            )}
            <div style={{ display: "flex", alignItems: "flex-end" }}>
              <Button
                type="button"
                variant="secondary"
                disabled={!search && !categoryId}
                onClick={() => {
                  setSearch("");
                  setCategoryId("");
                  setPage(1);
                }}
              >
                Clear filters
              </Button>
            </div>
          </div>

          {productsQuery.isPending && (
            <p className="empty-state" role="status">
              Loading products from /api/products…
            </p>
          )}

          {productsQuery.isError && (
            <div className="preview-panel" role="alert">
              <p className="error-state" style={{ margin: 0 }}>
                {productsQuery.error.message}
              </p>
              <div>
                <Button
                  type="button"
                  variant="secondary"
                  className="ui-button--sm"
                  onClick={() => void productsQuery.refetch()}
                >
                  Retry
                </Button>
              </div>
            </div>
          )}

          {productsQuery.data && (
            <>
              {productsQuery.data.data.length === 0 ? (
                <p className="empty-state">
                  {search || categoryId
                    ? "No products match these search or category filters."
                    : "No products exist yet. Create the first item using the form."}
                </p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>SKU</th>
                        <th>Product</th>
                        <th>Category</th>
                        <th>Price</th>
                        <th>Stock</th>
                        <th>Availability</th>
                        {isAdmin && <th>Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {productsQuery.data.data.map((product) => {
                        const availability =
                          product.stock === 0
                            ? { label: "Out of stock", variant: "danger" as const }
                            : product.stock <= product.minStock
                              ? { label: "Low stock", variant: "warning" as const }
                              : { label: "In stock", variant: "success" as const };

                        return (
                          <tr key={product.id}>
                            <td>
                              <code>{product.sku}</code>
                            </td>
                            <td>
                              <strong>{product.name}</strong>
                              {product.description && (
                                <p className="page-description" style={{ margin: 0, fontSize: 12 }}>
                                  {product.description}
                                </p>
                              )}
                            </td>
                            <td>{product.category?.name ?? product.categoryId}</td>
                            <td>{currency.format(product.price)}</td>
                            <td>
                              {product.stock}{" "}
                              <span className="page-description" style={{ fontSize: 12 }}>
                                (min {product.minStock})
                              </span>
                            </td>
                            <td>
                              <Badge variant={availability.variant}>{availability.label}</Badge>
                            </td>
                            {isAdmin && (
                              <td>
                                <div className="table-actions">
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    className="ui-button--sm"
                                    onClick={() => openEditModal(product)}
                                  >
                                    Edit
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="danger"
                                    className="ui-button--sm"
                                    onClick={() => setDeletingProduct(product)}
                                  >
                                    Delete
                                  </Button>
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div
                className="page-actions"
                style={{ marginTop: 16, alignItems: "center", justifyContent: "space-between" }}
              >
                <span className="page-description" style={{ margin: 0 }}>
                  Page {productsQuery.data.meta.page} of{" "}
                  {Math.max(productsQuery.data.meta.totalPages, 1)}
                </span>
                <div className="page-actions">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={page <= 1}
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={page >= productsQuery.data.meta.totalPages}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </Card>

        {isAdmin ? (
          <Card title="Create product">
            <form
              className="form-grid"
              onSubmit={createForm.handleSubmit((values) => createProduct.mutate(values))}
            >
              <Input
                label="SKU"
                placeholder="ELEC-005"
                {...createForm.register("sku")}
                error={createForm.formState.errors.sku?.message}
              />
              <Input
                label="Product name"
                placeholder="Ergonomic Mouse"
                {...createForm.register("name")}
                error={createForm.formState.errors.name?.message}
              />
              <Input
                label="Description"
                placeholder="Optional product specification"
                {...createForm.register("description")}
                error={createForm.formState.errors.description?.message}
              />
              <Input
                label="Unit price (USD)"
                type="number"
                step="0.01"
                min="0"
                {...createForm.register("price")}
                error={createForm.formState.errors.price?.message}
              />
              <Input
                label="Initial stock"
                type="number"
                min="0"
                {...createForm.register("stock")}
                error={createForm.formState.errors.stock?.message}
              />
              <Input
                label="Minimum stock alert"
                type="number"
                min="0"
                {...createForm.register("minStock")}
                error={createForm.formState.errors.minStock?.message}
              />
              {hasCategoriesSelect ? (
                <Select
                  label="Category"
                  {...createForm.register("categoryId")}
                  error={createForm.formState.errors.categoryId?.message}
                >
                  <option value="">Select a category…</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  label="Category ID"
                  placeholder="Category CUID"
                  {...createForm.register("categoryId")}
                  error={createForm.formState.errors.categoryId?.message}
                />
              )}
              {categoriesQuery.isError && (
                <p className="page-description" style={{ margin: 0, fontSize: 12 }}>
                  Categories dropdown unavailable ({categoriesQuery.error.message}). Enter a
                  category ID or merge Member 3&apos;s category endpoint.
                </p>
              )}
              <Button type="submit" disabled={createProduct.isPending}>
                {createProduct.isPending ? "Saving…" : "Create product"}
              </Button>
            </form>
          </Card>
        ) : (
          <Card title="Catalog permissions">
            <p className="page-description" style={{ margin: 0 }}>
              Signed in as <strong>OPERATOR</strong>. Creating, editing, and deleting products are
              restricted to administrators on both the interface and server API. Operators can review
              stock levels here and record receipts, issues, or adjustments in Stock Movements.
            </p>
            <div style={{ marginTop: 16 }}>
              <Link className="ui-button ui-button--primary" href="/dashboard/movements">
                Go to Stock Movements
              </Link>
            </div>
          </Card>
        )}
      </section>

      <Modal
        title={editingProduct ? `Edit ${editingProduct.sku}` : "Edit product"}
        open={Boolean(editingProduct)}
        onClose={() => setEditingProduct(null)}
      >
        {editingProduct && (
          <form
            className="form-grid"
            onSubmit={editForm.handleSubmit((values) =>
              updateProduct.mutate({ id: editingProduct.id, values })
            )}
          >
            <Input
              label="SKU"
              {...editForm.register("sku")}
              error={editForm.formState.errors.sku?.message}
            />
            <Input
              label="Product name"
              {...editForm.register("name")}
              error={editForm.formState.errors.name?.message}
            />
            <Input
              label="Description"
              {...editForm.register("description")}
              error={editForm.formState.errors.description?.message}
            />
            <Input
              label="Unit price (USD)"
              type="number"
              step="0.01"
              min="0"
              {...editForm.register("price")}
              error={editForm.formState.errors.price?.message}
            />
            <Input
              label="Minimum stock alert"
              type="number"
              min="0"
              {...editForm.register("minStock")}
              error={editForm.formState.errors.minStock?.message}
            />
            {hasCategoriesSelect ? (
              <Select
                label="Category"
                {...editForm.register("categoryId")}
                error={editForm.formState.errors.categoryId?.message}
              >
                <option value="">Select a category…</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            ) : (
              <Input
                label="Category ID"
                {...editForm.register("categoryId")}
                error={editForm.formState.errors.categoryId?.message}
              />
            )}
            <p className="page-description" style={{ margin: 0, fontSize: 13 }}>
              Current stock ({editingProduct.stock}) is modified only through audited movements.
            </p>
            <div className="modal-actions">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setEditingProduct(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updateProduct.isPending}>
                {updateProduct.isPending ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        title="Delete product"
        open={Boolean(deletingProduct)}
        onClose={() => setDeletingProduct(null)}
      >
        {deletingProduct && (
          <div style={{ display: "grid", gap: 14 }}>
            <p className="page-description" style={{ margin: 0 }}>
              Are you sure you want to delete <strong>{deletingProduct.name}</strong> (
              <code>{deletingProduct.sku}</code>)? Products with existing movement history cannot be
              deleted to preserve audit integrity.
            </p>
            <div className="modal-actions">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setDeletingProduct(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                disabled={deleteProduct.isPending}
                onClick={() => deleteProduct.mutate(deletingProduct.id)}
              >
                {deleteProduct.isPending ? "Deleting…" : "Confirm delete"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        title="Create category"
        open={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
      >
        <form
          className="form-grid"
          onSubmit={categoryForm.handleSubmit((values) => createCategory.mutate(values))}
        >
          <Input
            label="Category name"
            placeholder="Networking"
            {...categoryForm.register("name")}
            error={categoryForm.formState.errors.name?.message}
          />
          <Input
            label="Description"
            placeholder="Optional category details"
            {...categoryForm.register("description")}
            error={categoryForm.formState.errors.description?.message}
          />
          <div className="modal-actions">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCategoryModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={createCategory.isPending}>
              {createCategory.isPending ? "Creating…" : "Create category"}
            </Button>
          </div>
        </form>
      </Modal>
    </main>
  );
}
