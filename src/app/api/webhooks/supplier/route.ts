import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

const supplierEventSchema = z.object({
  eventId: z.string().min(1).max(128),
  event: z.literal("supplier.restock"),
  supplierId: z.string().min(1).max(128),
  productSku: z.string().min(1).max(64),
  quantity: z.number().int().positive()
}).strict();

// TODO: Member 4 - Persist verified supplier events and connect them to inventory workflows.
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

  console.info("Verified supplier restock event.", {
    eventId: parsed.data.eventId,
    supplierId: parsed.data.supplierId,
    productSku: parsed.data.productSku,
    quantity: parsed.data.quantity
  });
  return NextResponse.json({ data: { accepted: true, eventId: parsed.data.eventId } }, { status: 202 });
}
