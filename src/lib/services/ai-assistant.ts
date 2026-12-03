import { prisma } from "@/lib/prisma";

export type AiAssistantMode = "restock_suggestions" | "product_description";

export type AiSuggestionSource =
  | "local_deterministic"
  | "external_provider"
  | "local_fallback";

export interface GenerateInventorySuggestionInput {
  mode: AiAssistantMode;
  productName?: string;
  categoryName?: string;
  sku?: string;
  notes?: string;
  simulateProviderFailure?: boolean;
}

export interface RestockSuggestionItem {
  sku: string;
  name: string;
  categoryName: string;
  stock: number;
  minStock: number;
  suggestedReorderQty: number;
  urgency: "out_of_stock" | "low_stock";
}

export interface ProductDescriptionDraft {
  title: string;
  sku: string | null;
  categoryName: string | null;
  shortSummary: string;
  bulletPoints: string[];
  fullDraft: string;
}

export interface InventorySuggestionResult {
  mode: AiAssistantMode;
  source: AiSuggestionSource;
  degraded: boolean;
  providerWarning?: string;
  summary: string;
  generatedAt: string;
  totalProductsAnalyzed?: number;
  restockSuggestions?: RestockSuggestionItem[];
  productDescriptionDraft?: ProductDescriptionDraft;
  externalProviderNote?: string;
}

export const AI_LIMITATIONS: readonly string[] = [
  "Suggestions are informational only and never mutate inventory automatically.",
  "An authorized human user must review and approve any action before applying changes.",
  "No personal data, user records, or credentials are sent to external AI providers without explicit approval.",
  "External provider failures fall back gracefully to local deterministic analysis or can be disabled via AI_ASSISTANT_ENABLED=false."
];

const EXTERNAL_PROVIDER_TIMEOUT_MS = 6000;

export function isAiAssistantEnabled(): boolean {
  return process.env.AI_ASSISTANT_ENABLED !== "false";
}

export function isExternalProviderApproved(): boolean {
  return (
    process.env.AI_EXTERNAL_PROVIDER_APPROVED === "true" &&
    Boolean(process.env.AI_PROVIDER_URL) &&
    Boolean(process.env.AI_PROVIDER_API_KEY)
  );
}

function buildRestockSuggestionResult(
  products: Array<{
    sku: string;
    name: string;
    stock: number;
    minStock: number;
    category: { name: string };
  }>
): Omit<InventorySuggestionResult, "source" | "degraded" | "providerWarning"> {
  const restockSuggestions: RestockSuggestionItem[] = products
    .filter((product) => product.stock <= product.minStock)
    .map((product) => ({
      sku: product.sku,
      name: product.name,
      categoryName: product.category.name,
      stock: product.stock,
      minStock: product.minStock,
      suggestedReorderQty: Math.max(
        product.minStock * 2 - product.stock,
        product.minStock,
        5
      ),
      urgency: product.stock === 0 ? "out_of_stock" : "low_stock"
    }));

  const summary =
    restockSuggestions.length === 0
      ? `Analyzed ${products.length} products. All items are currently above their minimum stock thresholds.`
      : `Analyzed ${products.length} products and identified ${restockSuggestions.length} item(s) at or below minimum stock requiring human-reviewed restock.`;

  return {
    mode: "restock_suggestions",
    summary,
    generatedAt: new Date().toISOString(),
    totalProductsAnalyzed: products.length,
    restockSuggestions
  };
}

function buildProductDescriptionResult(
  input: GenerateInventorySuggestionInput
): Omit<InventorySuggestionResult, "source" | "degraded" | "providerWarning"> {
  const productName = input.productName?.trim() || "Inventory Product";
  const categoryName = input.categoryName?.trim() || null;
  const sku = input.sku?.trim() || null;
  const notes = input.notes?.trim() || "";

  const categoryText = categoryName ? ` in the ${categoryName} category` : "";
  const skuText = sku ? ` (SKU: ${sku})` : "";
  const shortSummary = `${productName}${skuText} is a catalogued inventory item${categoryText} prepared for operational tracking and stock control.`;

  const bulletPoints: string[] = [
    `Item name: ${productName}`,
    categoryName ? `Category: ${categoryName}` : "Category: General inventory",
    sku ? `Reference SKU: ${sku}` : "Reference SKU: Pending assignment",
    notes
      ? `Operational notes: ${notes}`
      : "Operational notes: Verify unit specifications and minimum stock threshold before publishing."
  ];

  const fullDraft = [
    shortSummary,
    notes ? `Key details: ${notes}.` : null,
    "Recommended for warehouse receiving, catalog listing, and reorder threshold tracking after human verification."
  ]
    .filter(Boolean)
    .join(" ");

  return {
    mode: "product_description",
    summary: `Generated a structured description draft for "${productName}". Review and edit before saving to the catalog.`,
    generatedAt: new Date().toISOString(),
    productDescriptionDraft: {
      title: productName,
      sku,
      categoryName,
      shortSummary,
      bulletPoints,
      fullDraft
    }
  };
}

async function callExternalAiProvider(
  input: GenerateInventorySuggestionInput,
  localResult: Omit<
    InventorySuggestionResult,
    "source" | "degraded" | "providerWarning"
  >
): Promise<string | null> {
  const providerUrl = process.env.AI_PROVIDER_URL;
  const apiKey = process.env.AI_PROVIDER_API_KEY;
  if (!providerUrl || !apiKey) {
    throw new Error("External AI provider credentials are missing.");
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, EXTERNAL_PROVIDER_TIMEOUT_MS);

  try {
    // Only non-sensitive operational data is ever forwarded when explicitly approved.
    const sanitizedPayload =
      input.mode === "restock_suggestions"
        ? {
            mode: input.mode,
            totalProductsAnalyzed: localResult.totalProductsAnalyzed ?? 0,
            lowStockCount: localResult.restockSuggestions?.length ?? 0,
            items: (localResult.restockSuggestions ?? []).map((item) => ({
              sku: item.sku,
              name: item.name,
              categoryName: item.categoryName,
              stock: item.stock,
              minStock: item.minStock,
              suggestedReorderQty: item.suggestedReorderQty
            }))
          }
        : {
            mode: input.mode,
            productName: input.productName?.trim(),
            categoryName: input.categoryName?.trim(),
            sku: input.sku?.trim(),
            notes: input.notes?.trim()
          };

    const response = await fetch(providerUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: process.env.AI_PROVIDER_MODEL || "default",
        ...sanitizedPayload
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`External AI provider returned status ${response.status}.`);
    }

    const payload: unknown = await response.json().catch(() => null);
    if (
      payload &&
      typeof payload === "object" &&
      "summary" in payload &&
      typeof payload.summary === "string" &&
      payload.summary.trim().length > 0
    ) {
      return payload.summary.trim();
    }

    return "External AI provider responded successfully.";
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function generateInventorySuggestion(
  input: GenerateInventorySuggestionInput
): Promise<InventorySuggestionResult> {
  // Strictly READ-ONLY Prisma query selecting only non-sensitive product fields.
  const localResult =
    input.mode === "restock_suggestions"
      ? buildRestockSuggestionResult(
          await prisma.product.findMany({
            select: {
              sku: true,
              name: true,
              stock: true,
              minStock: true,
              category: { select: { name: true } }
            },
            orderBy: [{ stock: "asc" }, { name: "asc" }]
          })
        )
      : buildProductDescriptionResult(input);

  if (input.simulateProviderFailure) {
    return {
      ...localResult,
      source: "local_fallback",
      degraded: true,
      providerWarning:
        "External AI provider is unavailable; showing local deterministic analysis instead."
    };
  }

  if (isExternalProviderApproved()) {
    try {
      const externalNote = await callExternalAiProvider(input, localResult);
      return {
        ...localResult,
        source: "external_provider",
        degraded: false,
        ...(externalNote ? { externalProviderNote: externalNote } : {})
      };
    } catch {
      return {
        ...localResult,
        source: "local_fallback",
        degraded: true,
        providerWarning:
          "External AI provider is unavailable; showing local deterministic analysis instead."
      };
    }
  }

  return {
    ...localResult,
    source: "local_deterministic",
    degraded: false
  };
}
