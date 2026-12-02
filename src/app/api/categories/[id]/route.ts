import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/api/auth-guard";
import {
  apiError,
  formatZodIssues,
  handlePrismaError,
  parseJsonBody
} from "@/lib/api/http";
import {
  resourceIdSchema,
  updateCategorySchema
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
      "Category id is invalid.",
      formatZodIssues(parsedId.error)
    );
  }

  try {
    const category = await prisma.category.findUnique({
      where: { id: parsedId.data },
      include: {
        _count: {
          select: { products: true }
        }
      }
    });

    if (!category) {
      return apiError(404, "NOT_FOUND", "Category not found.");
    }

    return NextResponse.json({ data: category });
  } catch (error) {
    return handlePrismaError(error, { resource: "Category" });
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
      "Category id is invalid.",
      formatZodIssues(parsedId.error)
    );
  }

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsedBody = updateCategorySchema.safeParse(bodyResult.data);
  if (!parsedBody.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Category update payload is invalid.",
      formatZodIssues(parsedBody.error)
    );
  }

  try {
    const updated = await prisma.category.update({
      where: { id: parsedId.data },
      data: parsedBody.data,
      include: {
        _count: {
          select: { products: true }
        }
      }
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    return handlePrismaError(error, {
      resource: "Category",
      uniqueField: "name"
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
      "Category id is invalid.",
      formatZodIssues(parsedId.error)
    );
  }

  try {
    await prisma.category.delete({
      where: { id: parsedId.data }
    });

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return handlePrismaError(error, { resource: "Category" });
  }
}
