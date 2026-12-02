import { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import type { ZodError } from "zod";

export interface ValidationIssue {
  field: string;
  message: string;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export function apiError(
  status: number,
  code: string,
  message: string,
  details?: unknown
) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {})
      }
    },
    { status }
  );
}

export async function parseJsonBody(
  request: NextRequest
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  try {
    const data: unknown = await request.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: apiError(
        400,
        "INVALID_JSON",
        "Request body must be valid JSON."
      )
    };
  }
}

export function formatZodIssues(error: ZodError): ValidationIssue[] {
  return error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : "root",
    message: issue.message
  }));
}

export function buildPaginationMeta(
  page: number,
  pageSize: number,
  total: number
): PaginationMeta {
  return {
    page,
    pageSize,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / pageSize)
  };
}

export function handlePrismaError(
  error: unknown,
  context: { resource: string; uniqueField?: string }
): NextResponse {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return apiError(
        409,
        "CONFLICT",
        `${context.resource} with this ${context.uniqueField ?? "value"} already exists.`
      );
    }
    if (error.code === "P2003") {
      return apiError(
        409,
        "CONFLICT",
        `Cannot complete operation because ${context.resource.toLowerCase()} has dependent or missing related records.`
      );
    }
    if (error.code === "P2025") {
      return apiError(404, "NOT_FOUND", `${context.resource} not found.`);
    }
  }

  if (error instanceof Prisma.PrismaClientInitializationError) {
    return apiError(
      503,
      "SERVICE_UNAVAILABLE",
      "Database service is temporarily unavailable."
    );
  }

  console.error(`${context.resource} API operation failed.`, {
    code:
      typeof error === "object" && error !== null && "code" in error
        ? String(error.code)
        : "UNKNOWN"
  });

  return apiError(500, "INTERNAL_ERROR", "An unexpected error occurred.");
}

export function serializeProduct<
  T extends { price: Prisma.Decimal | number | string }
>(product: T): Omit<T, "price"> & { price: number } {
  return {
    ...product,
    price: Number(product.price)
  };
}
