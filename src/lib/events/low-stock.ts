export interface LowStockAlertPayload {
  productId: string;
  sku: string;
  stock: number;
  minStock: number;
  timestamp?: string;
}

/**
 * Publishes a low-stock alert to the standalone WebSocket server after a
 * database transaction has committed. Failures are logged without throwing so
 * committed inventory mutations are never rolled back by alert transport issues.
 */
export async function publishLowStockAlert(payload: LowStockAlertPayload): Promise<boolean> {
  if (payload.stock > payload.minStock) {
    return false;
  }

  const publishUrl = process.env.WS_PUBLISH_URL ?? "http://127.0.0.1:4001/publish";
  const publishSecret = process.env.WS_PUBLISH_SECRET ?? process.env.AUTH_SECRET;

  if (!publishSecret || publishSecret.length < 32 || publishSecret.includes("replace-with")) {
    return false;
  }

  try {
    const response = await fetch(publishUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-ws-publish-secret": publishSecret
      },
      body: JSON.stringify({
        productId: payload.productId,
        sku: payload.sku,
        stock: payload.stock,
        minStock: payload.minStock,
        timestamp: payload.timestamp ?? new Date().toISOString()
      }),
      signal: AbortSignal.timeout(1500)
    });

    return response.ok;
  } catch {
    console.warn("Low-stock WebSocket server unreachable after commit.", {
      productId: payload.productId,
      sku: payload.sku
    });
    return false;
  }
}
