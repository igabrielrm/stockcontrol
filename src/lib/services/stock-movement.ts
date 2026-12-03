import type { MovementType } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export class ProductNotFoundError extends Error {
  readonly productId: string;

  constructor(productId: string) {
    super(`Product ${productId} was not found.`);
    this.name = "ProductNotFoundError";
    this.productId = productId;
  }
}

export class InsufficientStockError extends Error {
  readonly currentStock: number;
  readonly requestedDelta: number;

  constructor(currentStock: number, requestedDelta: number) {
    super(
      `Insufficient stock: current stock is ${currentStock}, requested delta is ${requestedDelta}.`
    );
    this.name = "InsufficientStockError";
    this.currentStock = currentStock;
    this.requestedDelta = requestedDelta;
  }
}

export interface RecordStockMovementInput {
  productId: string;
  type: MovementType;
  quantity: number;
  reason: string;
  actorUserId: string;
}

export async function recordStockMovement({
  productId,
  type,
  quantity,
  reason,
  actorUserId
}: RecordStockMovementInput) {
  const delta =
    type === "IN" ? quantity : type === "OUT" ? -quantity : quantity;

  return prisma.$transaction(async (tx) => {
    if (delta < 0) {
      const absDelta = Math.abs(delta);
      const updated = await tx.product.updateMany({
        where: { id: productId, stock: { gte: absDelta } },
        data: { stock: { decrement: absDelta } }
      });

      if (updated.count === 0) {
        const existing = await tx.product.findUnique({
          where: { id: productId },
          select: { id: true, stock: true }
        });
        if (!existing) {
          throw new ProductNotFoundError(productId);
        }
        throw new InsufficientStockError(existing.stock, delta);
      }
    } else if (delta > 0) {
      const existing = await tx.product.findUnique({
        where: { id: productId },
        select: { id: true }
      });
      if (!existing) {
        throw new ProductNotFoundError(productId);
      }

      await tx.product.update({
        where: { id: productId },
        data: { stock: { increment: delta } }
      });
    }

    const movement = await tx.movement.create({
      data: {
        productId,
        type,
        quantity,
        reason,
        userId: actorUserId
      },
      include: {
        product: {
          select: { id: true, sku: true, name: true, stock: true, minStock: true }
        },
        user: {
          select: { id: true, name: true, email: true, role: true }
        }
      }
    });

    return {
      movement,
      updatedStock: movement.product.stock,
      isLowStock: movement.product.stock <= movement.product.minStock
    };
  });
}
