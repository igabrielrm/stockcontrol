"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type {
  AiAssistantMode,
  InventorySuggestionResult
} from "@/lib/services/ai-assistant";

interface AssistantStatusResponse {
  data?: {
    enabled: boolean;
    externalProviderConfigured: boolean;
    requiresHumanReview: boolean;
    mutatesInventory: boolean;
    limitations: string[];
  };
  error?: {
    message?: string;
  };
}

interface AssistantSuggestionResponse {
  data?: InventorySuggestionResult & {
    requiresHumanReview: boolean;
    mutatesInventory: boolean;
    limitations: string[];
  };
  error?: {
    code?: string;
    message?: string;
  };
}

const SOURCE_LABELS: Record<InventorySuggestionResult["source"], string> = {
  local_deterministic: "Local deterministic analysis",
  external_provider: "External AI provider",
  local_fallback: "Local fallback (degraded)"
};

export default function AssistantPage() {
  const [enabled, setEnabled] = useState<boolean>(true);
  const [externalProviderConfigured, setExternalProviderConfigured] =
    useState<boolean>(false);
  const [limitations, setLimitations] = useState<string[]>([]);
  const [statusLoading, setStatusLoading] = useState<boolean>(true);
  const [statusError, setStatusError] = useState<string>("");

  const [mode, setMode] = useState<AiAssistantMode>("restock_suggestions");
  const [productName, setProductName] = useState<string>("");
  const [categoryName, setCategoryName] = useState<string>("");
  const [sku, setSku] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [simulateProviderFailure, setSimulateProviderFailure] =
    useState<boolean>(false);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string>("");
  const [result, setResult] = useState<
    (InventorySuggestionResult & {
      requiresHumanReview: boolean;
      mutatesInventory: boolean;
    }) | null
  >(null);

  useEffect(() => {
    let active = true;

    async function loadStatus() {
      setStatusLoading(true);
      setStatusError("");
      try {
        const response = await fetch("/api/ai-assistant", {
          method: "GET",
          cache: "no-store"
        });
        const json: AssistantStatusResponse = await response.json();
        if (!active) return;

        if (!response.ok || !json.data) {
          setStatusError(
            json.error?.message || "Unable to load AI assistant status."
          );
          return;
        }

        setEnabled(json.data.enabled);
        setExternalProviderConfigured(json.data.externalProviderConfigured);
        setLimitations(json.data.limitations);
      } catch {
        if (!active) return;
        setStatusError("Unable to load AI assistant status.");
      } finally {
        if (active) {
          setStatusLoading(false);
        }
      }
    }

    void loadStatus();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError("");
    setSubmitting(true);

    try {
      const payload =
        mode === "restock_suggestions"
          ? {
              mode,
              simulateProviderFailure
            }
          : {
              mode,
              productName,
              categoryName,
              sku,
              notes,
              simulateProviderFailure
            };

      const response = await fetch("/api/ai-assistant", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const json: AssistantSuggestionResponse = await response.json();
      if (!response.ok || !json.data) {
        setSubmitError(
          json.error?.message || "Failed to generate assistant suggestion."
        );
        return;
      }

      setResult(json.data);
    } catch {
      setSubmitError("Network error while requesting AI assistant suggestion.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="page-content">
      <header className="page-heading">
        <div>
          <h1>AI Assistant</h1>
          <p className="page-description">
            Read-only inventory suggestions and product description drafts with
            mandatory human review.
          </p>
        </div>
        <div className="page-actions">
          <Badge variant={enabled ? "success" : "danger"}>
            {statusLoading
              ? "Checking status..."
              : enabled
                ? "Assistant enabled"
                : "Assistant disabled"}
          </Badge>
          <Badge variant={externalProviderConfigured ? "info" : "default"}>
            {externalProviderConfigured
              ? "External provider approved"
              : "Local mode only"}
          </Badge>
        </div>
      </header>

      <section className="content-grid">
        <Card
          title="Human Review & Privacy Guardrails"
          action={<Badge variant="warning">Read-only / No auto-mutation</Badge>}
        >
          <div className="ui-toast ui-toast--info" role="note">
            <strong>Human-in-the-loop required:</strong> All outputs from this
            assistant are advisory drafts only. Stock levels, movements, and
            product records are never modified automatically.
          </div>
          {statusError && (
            <p className="form-error" role="alert" style={{ marginTop: "12px" }}>
              {statusError}
            </p>
          )}
          {limitations.length > 0 && (
            <ul style={{ margin: "14px 0 0", paddingLeft: "20px", lineHeight: 1.6 }}>
              {limitations.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Generate Suggestion">
          <form className="form-grid" onSubmit={handleSubmit}>
            <Select
              label="Assistant mode"
              name="mode"
              value={mode}
              onChange={(event) => {
                setMode(event.target.value as AiAssistantMode);
                setSubmitError("");
              }}
            >
              <option value="restock_suggestions">
                Restock suggestions (read-only low-stock scan)
              </option>
              <option value="product_description">
                Product description draft
              </option>
            </Select>

            {mode === "product_description" && (
              <>
                <Input
                  label="Product name"
                  name="productName"
                  placeholder="e.g., Thermal Barcode Printer"
                  value={productName}
                  onChange={(event) => setProductName(event.target.value)}
                  required
                  minLength={2}
                />
                <Input
                  label="Category (optional)"
                  name="categoryName"
                  placeholder="e.g., Warehouse Hardware"
                  value={categoryName}
                  onChange={(event) => setCategoryName(event.target.value)}
                />
                <Input
                  label="SKU (optional)"
                  name="sku"
                  placeholder="e.g., HW-PRT-042"
                  value={sku}
                  onChange={(event) => setSku(event.target.value)}
                />
                <div className="ui-field">
                  <label htmlFor="notes">Operational notes (optional)</label>
                  <textarea
                    id="notes"
                    name="notes"
                    rows={3}
                    placeholder="Key specs, packaging unit, or handling notes..."
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                  />
                </div>
              </>
            )}

            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                fontSize: "14px",
                fontWeight: 600,
                cursor: "pointer"
              }}
            >
              <input
                type="checkbox"
                checked={simulateProviderFailure}
                onChange={(event) =>
                  setSimulateProviderFailure(event.target.checked)
                }
              />
              Simulate provider failure (fallback test)
            </label>

            {submitError && (
              <p className="form-error" role="alert">
                {submitError}
              </p>
            )}

            <div className="page-actions">
              <Button type="submit" disabled={!enabled || submitting}>
                {submitting ? "Generating..." : "Generate suggestion"}
              </Button>
            </div>
          </form>
        </Card>

        {result && (
          <Card
            title="Assistant Output"
            action={
              <div className="page-actions">
                <Badge variant={result.degraded ? "warning" : "info"}>
                  {SOURCE_LABELS[result.source]}
                </Badge>
                <Badge variant="default">Human review required</Badge>
              </div>
            }
          >
            {result.providerWarning && (
              <div
                className="ui-toast ui-toast--error"
                role="status"
                style={{ marginBottom: "14px" }}
              >
                {result.providerWarning}
              </div>
            )}

            <p style={{ margin: "0 0 12px", lineHeight: 1.6 }}>{result.summary}</p>

            {result.externalProviderNote && (
              <p className="page-description" style={{ marginBottom: "12px" }}>
                Provider note: {result.externalProviderNote}
              </p>
            )}

            {result.mode === "restock_suggestions" &&
              result.restockSuggestions && (
                <>
                  {result.restockSuggestions.length === 0 ? (
                    <p className="empty-state">
                      No low-stock items require restocking right now.
                    </p>
                  ) : (
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>SKU</th>
                            <th>Product</th>
                            <th>Category</th>
                            <th>On hand</th>
                            <th>Minimum</th>
                            <th>Suggested reorder</th>
                            <th>Urgency</th>
                          </tr>
                        </thead>
                        <tbody>
                          {result.restockSuggestions.map((item) => (
                            <tr key={item.sku}>
                              <td>{item.sku}</td>
                              <td>{item.name}</td>
                              <td>{item.categoryName}</td>
                              <td>{item.stock}</td>
                              <td>{item.minStock}</td>
                              <td>{item.suggestedReorderQty}</td>
                              <td>
                                <Badge
                                  variant={
                                    item.urgency === "out_of_stock"
                                      ? "danger"
                                      : "warning"
                                  }
                                >
                                  {item.urgency === "out_of_stock"
                                    ? "Out of stock"
                                    : "Low stock"}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}

            {result.mode === "product_description" &&
              result.productDescriptionDraft && (
                <div className="content-grid" style={{ marginTop: "12px" }}>
                  <div>
                    <p className="metric-label">Draft title</p>
                    <p style={{ margin: "4px 0 0", fontWeight: 700 }}>
                      {result.productDescriptionDraft.title}
                    </p>
                  </div>
                  <div>
                    <p className="metric-label">Short summary</p>
                    <p style={{ margin: "4px 0 0", lineHeight: 1.6 }}>
                      {result.productDescriptionDraft.shortSummary}
                    </p>
                  </div>
                  <div>
                    <p className="metric-label">Structured highlights</p>
                    <ul style={{ margin: "6px 0 0", paddingLeft: "20px", lineHeight: 1.6 }}>
                      {result.productDescriptionDraft.bulletPoints.map(
                        (point) => (
                          <li key={point}>{point}</li>
                        )
                      )}
                    </ul>
                  </div>
                  <div>
                    <p className="metric-label">Full description draft</p>
                    <p style={{ margin: "4px 0 0", lineHeight: 1.6 }}>
                      {result.productDescriptionDraft.fullDraft}
                    </p>
                  </div>
                </div>
              )}
          </Card>
        )}
      </section>
    </main>
  );
}
