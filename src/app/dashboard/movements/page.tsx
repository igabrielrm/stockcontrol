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
import { Select } from "@/components/ui/select";
import { Toast } from "@/components/ui/toast";
import { readApiError } from "@/lib/client/api-error";

const movementSchema = z
  .object({
    type: z.enum(["IN", "OUT", "ADJUSTMENT"]),
    productId: z.string().trim().min(1, "Select or enter a product."),
    quantity: z.coerce.number().int("Quantity must be an integer."),
    reason: z
      .string()
      .trim()
      .min(3, "Reason must be at least 3 characters.")
      .max(500, "Reason cannot exceed 500 characters.")
  })
  .superRefine((values, context) => {
    if (values.type === "ADJUSTMENT" ? values.quantity === 0 : values.quantity <= 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["quantity"],
        message:
          values.type === "ADJUSTMENT"
            ? "Adjustment delta cannot be zero."
            : "Quantity must be positive."
      });
    }
  });

type MovementFormValues = z.infer<typeof movementSchema>;
type MovementTypeFilter = "" | "IN" | "OUT" | "ADJUSTMENT";

interface ProductOption {
  id: string;
  sku: string;
  name: string;
  stock: number;
  minStock: number;
}

interface MovementRecord {
  id: string;
  type: "IN" | "OUT" | "ADJUSTMENT";
  quantity: number;
  reason: string;
  productId: string;
  createdAt: string;
  product?: { id: string; sku: string; name: string };
  user?: { id: string; name: string; email: string; role: string };
}

interface MovementListResponse {
  data: MovementRecord[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

const movementBadgeVariant = {
  IN: "success",
  OUT: "warning",
  ADJUSTMENT: "info"
} as const;

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short"
});

async function loadProductOptions(): Promise<ProductOption[]> {
  const response = await fetch("/api/products?page=1&pageSize=100", {
    cache: "no-store"
  });
  if (!response.ok) {
    throw await readApiError(response, "Unable to load product options.");
  }

  const payload: unknown = await response.json();
  const parsed = z
    .object({
      data: z.array(
        z.object({
          id: z.string(),
          sku: z.string(),
          name: z.string(),
          stock: z.number(),
          minStock: z.number()
        })
      )
    })
    .safeParse(payload);

  if (!parsed.success) {
    throw new Error("Product options response was invalid.");
  }
  return parsed.data.data;
}

async function loadMovements(
  page: number,
  typeFilter: MovementTypeFilter,
  productFilter: string
): Promise<MovementListResponse> {
  const params = new URLSearchParams({ page: String(page), pageSize: "10" });
  if (typeFilter) params.set("type", typeFilter);
  if (productFilter) params.set("productId", productFilter);

  const response = await fetch(`/api/movements?${params}`, {
    cache: "no-store"
  });
  if (!response.ok) {
    throw await readApiError(response, "Unable to load stock movements.");
  }

  const payload: unknown = await response.json();
  const parsed = z
    .object({
      data: z.array(
        z.object({
          id: z.string(),
          type: z.enum(["IN", "OUT", "ADJUSTMENT"]),
          quantity: z.number(),
          reason: z.string(),
          productId: z.string(),
          createdAt: z.string(),
          product: z
            .object({ id: z.string(), sku: z.string(), name: z.string() })
            .optional(),
          user: z
            .object({
              id: z.string(),
              name: z.string(),
              email: z.string(),
              role: z.string()
            })
            .optional()
        })
      ),
      meta: z.object({
        page: z.number(),
        pageSize: z.number(),
        total: z.number(),
        totalPages: z.number()
      })
    })
    .safeParse(payload);

  if (!parsed.success) {
    throw new Error("Movement API returned an unexpected response format.");
  }
  return parsed.data;
}

export default function DashboardMovementsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState<MovementTypeFilter>("");
  const [productFilter, setProductFilter] = useState("");
  const [feedback, setFeedback] = useState<{
    variant: "success" | "error" | "info";
    text: string;
  } | null>(null);

  const productsQuery = useQuery({
    queryKey: ["products", "options"],
    queryFn: loadProductOptions,
    retry: false
  });

  const movementsQuery = useQuery({
    queryKey: ["movements", page, typeFilter, productFilter],
    queryFn: () => loadMovements(page, typeFilter, productFilter),
    retry: false
  });

  const form = useForm<MovementFormValues>({
    resolver: zodResolver(movementSchema),
    defaultValues: { type: "IN", productId: "", quantity: 1, reason: "" }
  });

  const movementType = form.watch("type");
  const selectedProductId = form.watch("productId");
  const rawQuantity = Number(form.watch("quantity"));
  const quantityValue = Number.isFinite(rawQuantity) ? Math.trunc(rawQuantity) : 0;

  const products = productsQuery.data ?? [];
  const selectedProduct = products.find((item) => item.id === selectedProductId) ?? null;

  const signedDelta =
    movementType === "IN"
      ? Math.max(0, quantityValue)
      : movementType === "OUT"
        ? -Math.max(0, quantityValue)
        : quantityValue;

  const projectedStock = selectedProduct
    ? selectedProduct.stock + signedDelta
    : null;
  const wouldGoNegative = projectedStock !== null && projectedStock < 0;
  const wouldTriggerLowStock =
    selectedProduct !== null &&
    projectedStock !== null &&
    projectedStock >= 0 &&
    projectedStock <= selectedProduct.minStock;

  const createMovement = useMutation({
    mutationFn: async (values: MovementFormValues) => {
      const response = await fetch("/api/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values)
      });
      if (!response.ok) {
        throw await readApiError(response, "Unable to record movement.");
      }
      return response.json() as Promise<{
        meta?: { updatedStock?: number; isLowStock?: boolean };
      }>;
    },
    onSuccess: async (payload) => {
      const updatedStock = payload.meta?.updatedStock;
      const isLowStock = payload.meta?.isLowStock;
      const stockDetail =
        typeof updatedStock === "number"
          ? ` Updated stock: ${updatedStock}${isLowStock ? " (low-stock alert active)" : ""}.`
          : "";
      setFeedback({
        variant: isLowStock ? "info" : "success",
        text: `Movement recorded successfully.${stockDetail}`
      });
      form.reset({ type: "IN", productId: selectedProductId, quantity: 1, reason: "" });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["movements"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] })
      ]);
    },
    onError: (error) => {
      setFeedback({ variant: "error", text: error.message });
    }
  });

  function handleSubmit(values: MovementFormValues) {
    if (wouldGoNegative) {
      form.setError("quantity", {
        type: "manual",
        message: `Insufficient stock: available stock is ${selectedProduct?.stock ?? 0}.`
      });
      return;
    }
    createMovement.mutate(values);
  }

  return (
    <main className="page-content">
      <header className="page-heading">
        <div>
          <div className="page-actions" style={{ marginBottom: 8 }}>
            <Badge variant="info">CSR · TanStack Query + React Hook Form</Badge>
            <Badge variant="default">Atomic stock ledger</Badge>
          </div>
          <h1>Stock movements</h1>
          <p className="page-description">
            Record receipts, issues, or audited adjustments with live stock projection and history.
          </p>
        </div>
        <Link className="ui-button ui-button--secondary" href="/dashboard/products">
          View products
        </Link>
      </header>

      {feedback && (
        <Toast variant={feedback.variant} className="dashboard-alert" style={{ marginTop: 16 }}>
          {feedback.text}
        </Toast>
      )}

      <section className="content-grid split-grid">
        <Card
          title="Movement audit history"
          action={
            movementsQuery.data ? (
              <Badge variant="default">{movementsQuery.data.meta.total} entries</Badge>
            ) : undefined
          }
        >
          <div className="catalog-filters" style={{ marginBottom: 16 }}>
            <Select
              label="Movement type"
              name="movement-type-filter"
              value={typeFilter}
              onChange={(event) => {
                setTypeFilter(event.target.value as MovementTypeFilter);
                setPage(1);
              }}
            >
              <option value="">All types</option>
              <option value="IN">IN (Receipts)</option>
              <option value="OUT">OUT (Issues)</option>
              <option value="ADJUSTMENT">ADJUSTMENT (Signed delta)</option>
            </Select>
            {productsQuery.isSuccess ? (
              <Select
                label="Product filter"
                name="movement-product-filter"
                value={productFilter}
                onChange={(event) => {
                  setProductFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All products ({products.length})</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.sku} — {product.name}
                  </option>
                ))}
              </Select>
            ) : (
              <Input
                label="Product ID filter"
                name="movement-product-id-filter"
                placeholder="Optional product ID"
                value={productFilter}
                onChange={(event) => {
                  setProductFilter(event.target.value);
                  setPage(1);
                }}
              />
            )}
            <div style={{ display: "flex", alignItems: "flex-end" }}>
              <Button
                type="button"
                variant="secondary"
                disabled={!typeFilter && !productFilter}
                onClick={() => {
                  setTypeFilter("");
                  setProductFilter("");
                  setPage(1);
                }}
              >
                Clear filters
              </Button>
            </div>
          </div>

          {movementsQuery.isPending && (
            <p className="empty-state" role="status">
              Loading movement history…
            </p>
          )}

          {movementsQuery.isError && (
            <div className="preview-panel" role="alert">
              <p className="error-state" style={{ margin: 0 }}>
                {movementsQuery.error.message}
              </p>
              <div>
                <Button
                  type="button"
                  variant="secondary"
                  className="ui-button--sm"
                  onClick={() => void movementsQuery.refetch()}
                >
                  Retry
                </Button>
              </div>
            </div>
          )}

          {movementsQuery.data && (
            <>
              {movementsQuery.data.data.length === 0 ? (
                <p className="empty-state">
                  {typeFilter || productFilter
                    ? "No movements match the selected filters."
                    : "No stock movements have been recorded yet."}
                </p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Type</th>
                        <th>Product</th>
                        <th>Delta</th>
                        <th>Reason</th>
                        <th>Actor</th>
                        <th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {movementsQuery.data.data.map((movement) => (
                        <tr key={movement.id}>
                          <td>
                            <Badge variant={movementBadgeVariant[movement.type]}>
                              {movement.type}
                            </Badge>
                          </td>
                          <td>
                            {movement.product ? (
                              <>
                                <strong>{movement.product.name}</strong>{" "}
                                <span className="page-description" style={{ fontSize: 12 }}>
                                  ({movement.product.sku})
                                </span>
                              </>
                            ) : (
                              <code>{movement.productId}</code>
                            )}
                          </td>
                          <td>
                            {movement.type === "IN"
                              ? `+${movement.quantity}`
                              : movement.type === "OUT"
                                ? `-${movement.quantity}`
                                : movement.quantity > 0
                                  ? `+${movement.quantity}`
                                  : movement.quantity}
                          </td>
                          <td>{movement.reason}</td>
                          <td>{movement.user?.name ?? "Verified session"}</td>
                          <td>{dateFormatter.format(new Date(movement.createdAt))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div
                className="page-actions"
                style={{ marginTop: 16, alignItems: "center", justifyContent: "space-between" }}
              >
                <span className="page-description" style={{ margin: 0 }}>
                  Page {movementsQuery.data.meta.page} of{" "}
                  {Math.max(movementsQuery.data.meta.totalPages, 1)}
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
                    disabled={page >= movementsQuery.data.meta.totalPages}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </Card>

        <Card title="Record stock movement">
          <form className="form-grid" onSubmit={form.handleSubmit(handleSubmit)}>
            <Select
              label="Movement type"
              {...form.register("type")}
              error={form.formState.errors.type?.message}
            >
              <option value="IN">IN — Stock receipt</option>
              <option value="OUT">OUT — Stock issue</option>
              <option value="ADJUSTMENT">ADJUSTMENT — Signed inventory count delta</option>
            </Select>

            {productsQuery.isSuccess && products.length > 0 ? (
              <Select
                label="Product"
                {...form.register("productId")}
                error={form.formState.errors.productId?.message}
              >
                <option value="">Select a product…</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.sku} — {product.name} (Stock: {product.stock}, Min: {product.minStock})
                  </option>
                ))}
              </Select>
            ) : (
              <Input
                label="Product ID"
                placeholder="Product CUID"
                {...form.register("productId")}
                error={form.formState.errors.productId?.message}
              />
            )}

            <Input
              label={movementType === "ADJUSTMENT" ? "Adjustment delta (+/-)" : "Quantity"}
              type="number"
              min={movementType === "ADJUSTMENT" ? undefined : "1"}
              {...form.register("quantity")}
              error={form.formState.errors.quantity?.message}
            />

            <Input
              label="Audit reason"
              placeholder="Supplier delivery #1042 or physical count reconciliation"
              {...form.register("reason")}
              error={form.formState.errors.reason?.message}
            />

            {selectedProduct && projectedStock !== null && (
              <div className="preview-panel" aria-live="polite">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <strong>Live stock preview</strong>
                  {wouldGoNegative ? (
                    <Badge variant="danger">Negative stock blocked</Badge>
                  ) : wouldTriggerLowStock ? (
                    <Badge variant="warning">Low-stock alert threshold</Badge>
                  ) : (
                    <Badge variant="success">Healthy stock</Badge>
                  )}
                </div>
                <div className="preview-metrics">
                  <span>Current: <strong>{selectedProduct.stock}</strong></span>
                  <span>
                    Change:{" "}
                    <strong>{signedDelta >= 0 ? `+${signedDelta}` : signedDelta}</strong>
                  </span>
                  <span>Projected: <strong>{projectedStock}</strong></span>
                  <span>Minimum: <strong>{selectedProduct.minStock}</strong></span>
                </div>
                {wouldGoNegative && (
                  <p className="form-error">
                    Stock cannot become negative. Reduce the quantity or use an IN receipt first.
                  </p>
                )}
              </div>
            )}

            <p className="page-description" style={{ margin: 0, fontSize: 13 }}>
              The authenticated user is attached by the server from the signed session cookie, never
              submitted by the browser.
            </p>

            <Button type="submit" disabled={createMovement.isPending || wouldGoNegative}>
              {createMovement.isPending ? "Recording…" : "Record movement"}
            </Button>
          </form>
        </Card>
      </section>
    </main>
  );
}
