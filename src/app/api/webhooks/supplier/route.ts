import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { publishLowStockAlert } from "@/lib/events/low-stock";
import { prisma } from "@/lib/prisma";

const supplierEventSchema = z
  .object({
    eventId: z.string().min(1).max(128),
    event: z.literal("supplier.restock"),
    supplierId: z.string().min(1).max(128),
    productSku: z.string().min(1).max(64),
    quantity: z.number().int().positive()
  })
  .strict();

export type SupplierRestockEvent = z.infer<typeof supplierEventSchema>;

export interface PersistSupplierRestockResult {
  persisted: boolean;
  duplicate?: boolean;
  productId?: string;
  movementId?: string;
  stock?: number;
  minStock?: number;
}

export async function persistSupplierRestock(
  event: SupplierRestockEvent
): Promise<PersistSupplierRestockResult> {
  if (!process.env.DATABASE_URL) {
    return { persisted: false };
  }

  const reasonMarker = `[supplier:${event.supplierId}][event:${event.eventId}]`;

  return prisma.$transaction(async (tx) => {
    const existing = await tx.movement.findFirst({
      where: { reason: { contains: reasonMarker } },
      select: { id: true, productId: true }
    });

    if (existing) {
      return {
        persisted: true,
        duplicate: true,
        productId: existing.productId,
        movementId: existing.id
      };
    }

    const product = await tx.product.findUnique({
      where: { sku: event.productSku },
      select: { id: true, stock: true, minStock: true }
    });

    if (!product) {
      throw new Error("PRODUCT_NOT_FOUND");
    }

    const systemUser = await tx.user.findFirst({
      where: { role: "ADMIN" },
      orderBy: { createdAt: "asc" },
      select: { id: true }
    });

    if (!systemUser) {
      throw new Error("SYSTEM_USER_MISSING");
    }

    const updatedProduct = await tx.product.update({
      where: { id: product.id },
      data: { stock: { increment: event.quantity } },
      select: { id: true, stock: true, minStock: true }
    });

    const movement = await tx.movement.create({
      data: {
        type: "IN",
        quantity: event.quantity,
        reason: `Supplier restock ${reasonMarker}`,
        productId: product.id,
        userId: systemUser.id
      },
      select: { id: true }
    });

    return {
      persisted: true,
      duplicate: false,
      productId: updatedProduct.id,
      movementId: movement.id,
      stock: updatedProduct.stock,
      minStock: updatedProduct.minStock
    };
  });
}

export async function POST(request: Request) {
  const secret = process.env.SUPPLIER_WEBHOOK_SECRET;
  if (!secret || secret.length < 32 || secret.includes("replace-with")) {
    return NextResponse.json(
      { error: { code: "WEBHOOK_NOT_CONFIGURED", message: "Supplier webhook is not configured." } },
      { status: 503 }
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 32_768) {
    return NextResponse.json(
      { error: { code: "PAYLOAD_TOO_LARGE", message: "Webhook payload exceeds the 32 KB limit." } },
      { status: 413 }
    );
  }

  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > 32_768) {
    return NextResponse.json(
      { error: { code: "PAYLOAD_TOO_LARGE", message: "Webhook payload exceeds the 32 KB limit." } },
      { status: 413 }
    );
  }

  const suppliedSignature = request.headers.get("x-supplier-signature") ?? "";
  const expectedSignature = `sha256=${createHmac("sha256", secret).update(rawBody).digest("hex")}`;
  const suppliedBytes = Buffer.from(suppliedSignature);
  const expectedBytes = Buffer.from(expectedSignature);
  if (
    suppliedBytes.length !== expectedBytes.length ||
    !timingSafeEqual(suppliedBytes, expectedBytes)
  ) {
    return NextResponse.json(
      { error: { code: "INVALID_SIGNATURE", message: "Webhook signature is invalid." } },
      { status: 401 }
    );
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Webhook body must be valid JSON." } },
      { status: 400 }
    );
  }

  const parsed = supplierEventSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Supplier restock event is invalid." } },
      { status: 400 }
    );
  }

  try {
    const result = await persistSupplierRestock(parsed.data);

    console.info("Verified supplier restock event.", {
      eventId: parsed.data.eventId,
      supplierId: parsed.data.supplierId,
      productSku: parsed.data.productSku,
      quantity: parsed.data.quantity,
      persisted: result.persisted,
      duplicate: result.duplicate ?? false
    });

    if (
      result.persisted &&
      !result.duplicate &&
      result.productId &&
      typeof result.stock === "number" &&
      typeof result.minStock === "number" &&
      result.stock <= result.minStock
    ) {
      await publishLowStockAlert({
        productId: result.productId,
        sku: parsed.data.productSku,
        stock: result.stock,
        minStock: result.minStock
      });
    }

    return NextResponse.json(
      {
        data: {
          accepted: true,
          eventId: parsed.data.eventId,
          persisted: result.persisted,
          ...(result.movementId ? { movementId: result.movementId } : {})
        }
      },
      { status: 202 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "UNKNOWN_ERROR";
    if (message === "PRODUCT_NOT_FOUND") {
      return NextResponse.json(
        { error: { code: "PRODUCT_NOT_FOUND", message: "Referenced product SKU was not found." } },
        { status: 404 }
      );
    }
    if (message === "SYSTEM_USER_MISSING") {
      return NextResponse.json(
        { error: { code: "SERVICE_UNAVAILABLE", message: "No system admin user is available to record the movement." } },
        { status: 503 }
      );
    }

    console.error("Failed to process supplier restock event.", {
      eventId: parsed.data.eventId,
      supplierId: parsed.data.supplierId
    });
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Unable to process supplier restock event." } },
      { status: 500 }
    );
  }
}
