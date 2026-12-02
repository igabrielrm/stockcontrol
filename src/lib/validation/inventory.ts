import { z } from "zod";

const emptyToUndefined = (value: unknown) => {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
};

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10)
});

export const resourceIdSchema = z.string().trim().min(1).max(64);

export const categoryListQuerySchema = paginationQuerySchema.extend({
  search: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(100).optional()
  )
});

export const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).nullable().optional()
});

export const updateCategorySchema = createCategorySchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided."
  });

export const productListQuerySchema = paginationQuerySchema.extend({
  search: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(100).optional()
  ),
  categoryId: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(64).optional()
  )
});

export const createProductSchema = z.object({
  sku: z.string().trim().min(2).max(64),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).nullable().optional(),
  price: z.number().finite().min(0).max(99999999.99),
  stock: z.number().int().min(0).default(0),
  minStock: z.number().int().min(0).default(0),
  categoryId: z.string().trim().min(1).max(64)
});

export const updateProductSchema = createProductSchema
  .omit({ stock: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided."
  });

export const movementListQuerySchema = paginationQuerySchema.extend({
  productId: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(64).optional()
  ),
  type: z.preprocess(
    emptyToUndefined,
    z.enum(["IN", "OUT", "ADJUSTMENT"]).optional()
  )
});
