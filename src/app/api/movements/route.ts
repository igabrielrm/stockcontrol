import type { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/api/auth-guard";
import {
  apiError,
  buildPaginationMeta,
  formatZodIssues,
  handlePrismaError
} from "@/lib/api/http";
import { movementListQuerySchema } from "@/lib/validation/inventory";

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

// TODO: Member 3 (SC-8) - Implement transactional stock movement creation; derive userId from the verified session.
export async function POST() {
  return apiError(
    501,
    "NOT_IMPLEMENTED",
    "Movement creation is not implemented yet."
  );
}
