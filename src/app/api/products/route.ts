import type { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/api/auth-guard";
import {
  apiError,
  buildPaginationMeta,
  formatZodIssues,
  handlePrismaError,
  parseJsonBody,
  serializeProduct
} from "@/lib/api/http";
import {
  createProductSchema,
  productListQuerySchema
} from "@/lib/validation/inventory";

export async function GET(request: NextRequest) {
  const auth = await requireApiSession(request);
  if (!auth.ok) return auth.response;

  const parsedQuery = productListQuerySchema.safeParse(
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

  const { page, pageSize, search, categoryId } = parsedQuery.data;
  const where: Prisma.ProductWhereInput = {
    ...(categoryId ? { categoryId } : {}),
    ...(search
      ? {
          OR: [
            { sku: { contains: search, mode: "insensitive" } },
            { name: { contains: search, mode: "insensitive" } }
          ]
        }
      : {})
  };

  try {
    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          category: {
            select: { id: true, name: true }
          }
        }
      }),
      prisma.product.count({ where })
    ]);

    return NextResponse.json({
      data: products.map(serializeProduct),
      meta: buildPaginationMeta(page, pageSize, total)
    });
  } catch (error) {
    return handlePrismaError(error, { resource: "Product" });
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

  const parsedBody = createProductSchema.safeParse(bodyResult.data);
  if (!parsedBody.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Product payload is invalid.",
      formatZodIssues(parsedBody.error)
    );
  }

  try {
    const category = await prisma.category.findUnique({
      where: { id: parsedBody.data.categoryId },
      select: { id: true }
    });
    if (!category) {
      return apiError(
        404,
        "CATEGORY_NOT_FOUND",
        "Referenced category does not exist."
      );
    }

    const created = await prisma.product.create({
      data: {
        sku: parsedBody.data.sku,
        name: parsedBody.data.name,
        description: parsedBody.data.description ?? null,
        price: parsedBody.data.price,
        stock: parsedBody.data.stock,
        minStock: parsedBody.data.minStock,
        categoryId: parsedBody.data.categoryId
      },
      include: {
        category: {
          select: { id: true, name: true }
        }
      }
    });

    return NextResponse.json(
      { data: serializeProduct(created) },
      { status: 201 }
    );
  } catch (error) {
    return handlePrismaError(error, {
      resource: "Product",
      uniqueField: "SKU"
    });
  }
}
