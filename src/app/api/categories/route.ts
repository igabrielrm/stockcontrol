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
  categoryListQuerySchema,
  createCategorySchema
} from "@/lib/validation/inventory";

export async function GET(request: NextRequest) {
  const auth = await requireApiSession(request);
  if (!auth.ok) return auth.response;

  const parsedQuery = categoryListQuerySchema.safeParse(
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

  const { page, pageSize, search } = parsedQuery.data;
  const where: Prisma.CategoryWhereInput = search
    ? {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { description: { contains: search, mode: "insensitive" } }
        ]
      }
    : {};

  try {
    const [categories, total] = await Promise.all([
      prisma.category.findMany({
        where,
        orderBy: { name: "asc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          _count: {
            select: { products: true }
          }
        }
      }),
      prisma.category.count({ where })
    ]);

    return NextResponse.json({
      data: categories,
      meta: buildPaginationMeta(page, pageSize, total)
    });
  } catch (error) {
    return handlePrismaError(error, { resource: "Category" });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiSession(request, {
    roles: ["ADMIN"],
    checkOrigin: true
  });
  if (!auth.ok) return auth.response;

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsedBody = createCategorySchema.safeParse(bodyResult.data);
  if (!parsedBody.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Category payload is invalid.",
      formatZodIssues(parsedBody.error)
    );
  }

  try {
    const created = await prisma.category.create({
      data: {
        name: parsedBody.data.name,
        description: parsedBody.data.description ?? null
      },
      include: {
        _count: {
          select: { products: true }
        }
      }
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handlePrismaError(error, {
      resource: "Category",
      uniqueField: "name"
    });
  }
}
