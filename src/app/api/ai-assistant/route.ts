import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireApiSession } from "@/lib/api/auth-guard";
import {
  apiError,
  formatZodIssues,
  handlePrismaError,
  parseJsonBody
} from "@/lib/api/http";
import {
  AI_LIMITATIONS,
  generateInventorySuggestion,
  isAiAssistantEnabled,
  isExternalProviderApproved
} from "@/lib/services/ai-assistant";

const aiAssistantRequestSchema = z
  .object({
    mode: z.enum(["restock_suggestions", "product_description"]),
    productName: z.string().trim().optional(),
    categoryName: z.string().trim().optional(),
    sku: z.string().trim().optional(),
    notes: z.string().trim().optional(),
    simulateProviderFailure: z.boolean().optional()
  })
  .superRefine((data, ctx) => {
    if (
      data.mode === "product_description" &&
      (!data.productName || data.productName.length < 2)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["productName"],
        message: "Product name must be at least 2 characters."
      });
    }
  });

export async function GET(request: NextRequest) {
  const auth = await requireApiSession(request);
  if (!auth.ok) {
    return auth.response;
  }

  return NextResponse.json({
    data: {
      enabled: isAiAssistantEnabled(),
      externalProviderConfigured: isExternalProviderApproved(),
      requiresHumanReview: true,
      mutatesInventory: false,
      limitations: AI_LIMITATIONS
    }
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiSession(request, {
    roles: ["ADMIN", "OPERATOR"],
    checkOrigin: true
  });
  if (!auth.ok) {
    return auth.response;
  }

  if (!isAiAssistantEnabled()) {
    return apiError(
      503,
      "FEATURE_DISABLED",
      "AI assistant is disabled by configuration.",
      { limitations: AI_LIMITATIONS }
    );
  }

  const parsedBody = await parseJsonBody(request);
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const validation = aiAssistantRequestSchema.safeParse(parsedBody.data);
  if (!validation.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Invalid AI assistant request.",
      formatZodIssues(validation.error)
    );
  }

  try {
    const result = await generateInventorySuggestion(validation.data);

    return NextResponse.json({
      data: {
        ...result,
        requiresHumanReview: true,
        mutatesInventory: false,
        limitations: AI_LIMITATIONS
      }
    });
  } catch (error) {
    return handlePrismaError(error, { resource: "AI assistant" });
  }
}
