import { buildSchema, graphql } from "graphql";
import { z } from "zod";
import type { SessionPayload } from "@/lib/auth/session";
import { publishLowStockAlert } from "@/lib/events/low-stock";
import { prisma } from "@/lib/prisma";

export const inventoryGraphqlSchema = buildSchema(`
  enum MovementType {
    IN
    OUT
    ADJUSTMENT
  }

  type CategorySummary {
    id: ID!
    name: String!
  }

  type ProductStock {
    id: ID!
    sku: String!
    name: String!
    stock: Int!
    minStock: Int!
    price: Float!
    lowStock: Boolean!
    category: CategorySummary
  }

  type MovementRecord {
    id: ID!
    type: MovementType!
    quantity: Int!
    reason: String!
    productId: ID!
    userId: ID!
    createdAt: String!
    product: ProductStock!
  }

  input CreateMovementInput {
    productId: ID!
    type: MovementType!
    quantity: Int!
    reason: String!
  }

  type Query {
    products(search: String, lowStockOnly: Boolean, limit: Int): [ProductStock!]!
    product(sku: String!): ProductStock
  }

  type Mutation {
    createMovement(input: CreateMovementInput!): MovementRecord!
  }
`);

const createMovementInputSchema = z
  .object({
    productId: z.string().min(1).max(128),
    type: z.enum(["IN", "OUT", "ADJUSTMENT"]),
    quantity: z.number().int().refine((n) => n !== 0, "Quantity must be non-zero."),
    reason: z.string().trim().min(2).max(240)
  })
  .superRefine((val, ctx) => {
    if ((val.type === "IN" || val.type === "OUT") && val.quantity <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["quantity"],
        message: "IN and OUT movements require a positive quantity."
      });
    }
  });

export interface GraphqlProductRecord {
  id: string;
  sku: string;
  name: string;
  stock: number;
  minStock: number;
  price: number;
  lowStock: boolean;
  category: { id: string; name: string } | null;
}

export interface GraphqlMovementRecord {
  id: string;
  type: "IN" | "OUT" | "ADJUSTMENT";
  quantity: number;
  reason: string;
  productId: string;
  userId: string;
  createdAt: string;
  product: GraphqlProductRecord;
}

export interface InventoryGraphqlGateway {
  listProducts: (args: {
    search?: string;
    lowStockOnly?: boolean;
    limit?: number;
  }) => Promise<GraphqlProductRecord[]>;
  getProductBySku: (sku: string) => Promise<GraphqlProductRecord | null>;
  createMovement: (args: {
    productId: string;
    type: "IN" | "OUT" | "ADJUSTMENT";
    quantity: number;
    reason: string;
    userId: string;
  }) => Promise<GraphqlMovementRecord>;
}

const prismaInventoryGateway: InventoryGraphqlGateway = {
  async listProducts({ search, lowStockOnly, limit }) {
    const take = Math.min(Math.max(limit ?? 25, 1), 100);
    const trimmed = search?.trim();
    const rows = await prisma.product.findMany({
      where: trimmed
        ? {
            OR: [
              { name: { contains: trimmed, mode: "insensitive" } },
              { sku: { contains: trimmed, mode: "insensitive" } }
            ]
          }
        : undefined,
      include: { category: { select: { id: true, name: true } } },
      orderBy: { name: "asc" },
      take
    });

    const mapped: GraphqlProductRecord[] = rows.map((row) => ({
      id: row.id,
      sku: row.sku,
      name: row.name,
      stock: row.stock,
      minStock: row.minStock,
      price: Number(row.price),
      lowStock: row.stock <= row.minStock,
      category: row.category
    }));

    return lowStockOnly ? mapped.filter((item) => item.lowStock) : mapped;
  },

  async getProductBySku(sku) {
    const row = await prisma.product.findUnique({
      where: { sku },
      include: { category: { select: { id: true, name: true } } }
    });
    if (!row) return null;
    return {
      id: row.id,
      sku: row.sku,
      name: row.name,
      stock: row.stock,
      minStock: row.minStock,
      price: Number(row.price),
      lowStock: row.stock <= row.minStock,
      category: row.category
    };
  },

  async createMovement({ productId, type, quantity, reason, userId }) {
    return prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: productId },
        include: { category: { select: { id: true, name: true } } }
      });

      if (!product) {
        throw new Error("PRODUCT_NOT_FOUND");
      }

      const delta = type === "OUT" ? -quantity : quantity;
      const nextStock = product.stock + delta;
      if (nextStock < 0) {
        throw new Error("INSUFFICIENT_STOCK");
      }

      const updatedProduct = await tx.product.update({
        where: { id: product.id },
        data: { stock: nextStock },
        include: { category: { select: { id: true, name: true } } }
      });

      const movement = await tx.movement.create({
        data: {
          type,
          quantity,
          reason,
          productId: product.id,
          userId
        }
      });

      return {
        id: movement.id,
        type: movement.type,
        quantity: movement.quantity,
        reason: movement.reason,
        productId: movement.productId,
        userId: movement.userId,
        createdAt: movement.createdAt.toISOString(),
        product: {
          id: updatedProduct.id,
          sku: updatedProduct.sku,
          name: updatedProduct.name,
          stock: updatedProduct.stock,
          minStock: updatedProduct.minStock,
          price: Number(updatedProduct.price),
          lowStock: updatedProduct.stock <= updatedProduct.minStock,
          category: updatedProduct.category
        }
      };
    });
  }
};

export async function executeInventoryGraphql(params: {
  query: string;
  variables?: Record<string, unknown>;
  operationName?: string;
  session: SessionPayload;
  gateway?: InventoryGraphqlGateway;
  notifyLowStock?: typeof publishLowStockAlert;
}) {
  const {
    query,
    variables,
    operationName,
    session,
    gateway = prismaInventoryGateway,
    notifyLowStock = publishLowStockAlert
  } = params;

  const rootValue = {
    products: async (args: { search?: string; lowStockOnly?: boolean; limit?: number }) =>
      gateway.listProducts(args),

    product: async (args: { sku: string }) => {
      const sku = args.sku?.trim();
      if (!sku) {
        throw new Error("SKU is required.");
      }
      return gateway.getProductBySku(sku);
    },

    createMovement: async (args: { input: unknown }) => {
      const parsed = createMovementInputSchema.safeParse(args.input);
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? "Invalid movement input.");
      }

      if (parsed.data.type === "ADJUSTMENT" && session.role !== "ADMIN") {
        throw new Error("FORBIDDEN_ROLE: Only ADMIN users can record ADJUSTMENT movements.");
      }

      const movement = await gateway.createMovement({
        ...parsed.data,
        userId: session.sub
      });

      if (movement.product.stock <= movement.product.minStock) {
        await notifyLowStock({
          productId: movement.product.id,
          sku: movement.product.sku,
          stock: movement.product.stock,
          minStock: movement.product.minStock
        });
      }

      return movement;
    }
  };

  return graphql({
    schema: inventoryGraphqlSchema,
    source: query,
    rootValue,
    variableValues: variables,
    operationName
  });
}
