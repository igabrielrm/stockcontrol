"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

// TODO: Member 2 - Implement the stock IN/OUT/ADJUSTMENT form with live inventory feedback.

const movementSchema = z.object({
  type: z.enum(["IN", "OUT", "ADJUSTMENT"]),
  productId: z.string().trim().min(1),
  quantity: z.coerce.number().int(),
  reason: z.string().trim().min(3).max(500)
}).superRefine((values, context) => {
  if (values.type === "ADJUSTMENT" ? values.quantity === 0 : values.quantity <= 0) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["quantity"],
      message: values.type === "ADJUSTMENT" ? "Adjustment delta cannot be zero." : "Quantity must be positive."
    });
  }
});

type MovementFormValues = z.infer<typeof movementSchema>;

export default function DashboardMovementsPage() {
  const [message, setMessage] = useState("");
  const form = useForm<MovementFormValues>({
    resolver: zodResolver(movementSchema),
    defaultValues: { type: "IN", productId: "", quantity: 1, reason: "" }
  });
  const movementType = form.watch("type");
  const createMovement = useMutation({
    mutationFn: async (values: MovementFormValues) => {
      const response = await fetch("/api/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values)
      });
      if (!response.ok) throw new Error("The movement API is not ready yet. See the Member 3 TODO.");
      return response.json();
    },
    onSuccess: () => {
      setMessage("Movement recorded successfully.");
      form.reset({ type: "IN", productId: "", quantity: 1, reason: "" });
    },
    onError: (error) => setMessage(error.message)
  });

  return (
    <main className="page-content">
      <header className="page-heading">
        <div>
          <h1>Stock movements</h1>
          <p className="page-description">Record a stock receipt, issue, or audited adjustment.</p>
        </div>
      </header>
      <section className="content-grid">
        <Card title="New movement">
          <form className="form-grid" onSubmit={form.handleSubmit((values) => createMovement.mutate(values))}>
            <Select label="Movement type" {...form.register("type")} error={form.formState.errors.type?.message}>
              <option value="IN">Stock in</option>
              <option value="OUT">Stock out</option>
              <option value="ADJUSTMENT">Adjustment</option>
            </Select>
            <Input label="Product ID" {...form.register("productId")} error={form.formState.errors.productId?.message} />
            <Input label={movementType === "ADJUSTMENT" ? "Adjustment delta" : "Quantity"} type="number" min={movementType === "ADJUSTMENT" ? undefined : "1"} {...form.register("quantity")} error={form.formState.errors.quantity?.message} />
            <Input label="Reason" {...form.register("reason")} error={form.formState.errors.reason?.message} />
            <p className="page-description">The authenticated user is attached by the server, never submitted by the browser.</p>
            <Button type="submit" disabled={createMovement.isPending}>{createMovement.isPending ? "Saving…" : "Record movement"}</Button>
            {message && <p className={createMovement.isError ? "form-error" : "form-success"} role="status">{message}</p>}
          </form>
        </Card>
      </section>
    </main>
  );
}
