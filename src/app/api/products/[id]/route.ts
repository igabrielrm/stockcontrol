import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/api/auth-guard";
import {
  apiError,
  formatZodIssues,
  handlePrismaError,
  parseJsonBody,
  serializeProduct
} from "@/lib/api/http";
import {
  resourceIdSchema,
  updateProductSchema
} from "@/lib/validation/inventory";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  const auth = await requireApiSession(request);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const parsedId = resourceIdSchema.safeParse(rawId);
  if (!parsedId.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Product id is invalid.",
      formatZodIssues(parsedId.error)
    );
  }

  try {
    const product = await prisma.product.findUnique({
      where: { id: parsedId.data },
      include: {
        category: {
          select: { id: true, name: true }
        }
      }
    });

    if (!product) {
      return apiError(404, "NOT_FOUND", "Product not found.");
    }

    return NextResponse.json({ data: serializeProduct(product) });
  } catch (error) {
    return handlePrismaError(error, { resource: "Product" });
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireApiSession(request, {
    roles: ["ADMIN"],
    checkOrigin: true
  });
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const parsedId = resourceIdSchema.safeParse(rawId);
  if (!parsedId.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Product id is invalid.",
      formatZodIssues(parsedId.error)
    );
  }

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsedBody = updateProductSchema.safeParse(bodyResult.data);
  if (!parsedBody.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Product update payload is invalid.",
      formatZodIssues(parsedBody.error)
    );
  }

  try {
    if (parsedBody.data.categoryId) {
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
    }

    const updated = await prisma.product.update({
      where: { id: parsedId.data },
      data: parsedBody.data,
      include: {
        category: {
          select: { id: true, name: true }
        }
      }
    });

    return NextResponse.json({ data: serializeProduct(updated) });
  } catch (error) {
    return handlePrismaError(error, {
      resource: "Product",
      uniqueField: "SKU"
    });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const auth = await requireApiSession(request, {
    roles: ["ADMIN"],
    checkOrigin: true
  });
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const parsedId = resourceIdSchema.safeParse(rawId);
  if (!parsedId.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Product id is invalid.",
      formatZodIssues(parsedId.error)
    );
  }

  try {
    await prisma.product.delete({
      where: { id: parsedId.data }
    });

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return handlePrismaError(error, { resource: "Product" });
  }
}
