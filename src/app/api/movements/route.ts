import type { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/api/auth-guard";
import {
  apiError,
  buildPaginationMeta,
  formatZodIssues,
  handlePrismaError,
  parseJsonBody
} from "@/lib/api/http";
import {
  InsufficientStockError,
  ProductNotFoundError,
  recordStockMovement
} from "@/lib/services/stock-movement";
import { movementListQuerySchema } from "@/lib/validation/inventory";
import { createMovementSchema } from "@/lib/validation/movement";

export async function GET(request: NextRequest) {
  const auth = await requireApiSession(request);
  if (!auth.ok) return auth.response;

  const parsedQuery = movementListQuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams.entries())
  );
  if (!parsedQuery.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Query parameters are invalid.",
      formatZodIssues(parsedQuery.error)
    );
  }

  const { page, pageSize, productId, type } = parsedQuery.data;
  const where: Prisma.MovementWhereInput = {
    ...(productId ? { productId } : {}),
    ...(type ? { type } : {})
  };

  try {
    const [movements, total] = await Promise.all([
      prisma.movement.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          product: {
            select: { id: true, sku: true, name: true }
          },
          user: {
            select: { id: true, name: true, email: true, role: true }
          }
        }
      }),
      prisma.movement.count({ where })
    ]);

    return NextResponse.json({
      data: movements,
      meta: buildPaginationMeta(page, pageSize, total)
    });
  } catch (error) {
    return handlePrismaError(error, { resource: "Movement" });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiSession(request, {
    roles: ["ADMIN", "OPERATOR"],
    checkOrigin: true
  });
  if (!auth.ok) return auth.response;

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsedBody = createMovementSchema.safeParse(bodyResult.data);
  if (!parsedBody.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Movement payload is invalid.",
      formatZodIssues(parsedBody.error)
    );
  }

  try {
    const result = await recordStockMovement({
      ...parsedBody.data,
      actorUserId: auth.session.sub
    });

    return NextResponse.json(
      {
        data: result.movement,
        meta: {
          updatedStock: result.updatedStock,
          isLowStock: result.isLowStock
        }
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof ProductNotFoundError) {
      return apiError(404, "NOT_FOUND", error.message);
    }
    if (error instanceof InsufficientStockError) {
      return apiError(409, "INSUFFICIENT_STOCK", error.message, {
        currentStock: error.currentStock,
        requestedDelta: error.requestedDelta
      });
    }
    return handlePrismaError(error, { resource: "Movement" });
  }
}
