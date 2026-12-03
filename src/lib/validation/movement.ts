import { z } from "zod";

export const createMovementSchema = z
  .object({
    productId: z.string().trim().min(1).max(64),
    type: z.enum(["IN", "OUT", "ADJUSTMENT"]),
    quantity: z.number().int(),
    reason: z.string().trim().min(3).max(250)
  })
  .strict()
  .superRefine((data, ctx) => {
    if ((data.type === "IN" || data.type === "OUT") && data.quantity <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["quantity"],
        message: `Quantity must be greater than 0 for ${data.type} movements.`
      });
    }

    if (data.type === "ADJUSTMENT" && data.quantity === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["quantity"],
        message: "Quantity cannot be 0 for ADJUSTMENT movements."
      });
    }
  });

export type CreateMovementInput = z.infer<typeof createMovementSchema>;
