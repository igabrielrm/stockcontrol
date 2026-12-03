import { pathToFileURL } from "node:url";
import { WebSocket } from "ws";
import type { LowStockEventMessage } from "./server";

export interface ReconnectingWsClientOptions {
  url: string;
  token: string;
  initialDelayMs?: number;
  maxDelayMs?: number;
  backoffFactor?: number;
  maxRetries?: number;
  onAlert: (alert: LowStockEventMessage) => void;
  onConnected?: () => void;
  onDisconnected?: (code: number, attempt: number) => void;
  onError?: (error: Error) => void;
}

export interface ReconnectingWsClient {
  close: () => void;
  getAttemptCount: () => number;
  isConnected: () => boolean;
}

export function calculateBackoffDelay(
  attempt: number,
  initialDelayMs = 250,
  maxDelayMs = 10_000,
  backoffFactor = 2
): number {
  const exponent = Math.max(0, attempt - 1);
  return Math.min(maxDelayMs, Math.round(initialDelayMs * Math.pow(backoffFactor, exponent)));
}

export function connectLowStockClient(options: ReconnectingWsClientOptions): ReconnectingWsClient {
  const {
    url,
    token,
    initialDelayMs = 250,
    maxDelayMs = 10_000,
    backoffFactor = 2,
    maxRetries = 10,
    onAlert,
    onConnected,
    onDisconnected,
    onError
  } = options;

  let socket: WebSocket | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let manuallyClosed = false;
  let attempts = 0;
  let connected = false;

  const connect = () => {
    if (manuallyClosed) return;

    socket = new WebSocket(url, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    socket.on("open", () => {
      connected = true;
      attempts = 0;
      onConnected?.();
    });

    socket.on("message", (raw) => {
      try {
        const parsed = JSON.parse(raw.toString("utf8")) as LowStockEventMessage;
        if (parsed?.event === "inventory.low_stock" && parsed.data) {
          onAlert(parsed);
        }
      } catch {
        onError?.(new Error("Received malformed WebSocket message."));
      }
    });

    socket.on("error", (err) => {
      onError?.(err instanceof Error ? err : new Error(String(err)));
    });

    socket.on("close", (code) => {
      connected = false;
      if (manuallyClosed) return;

      attempts += 1;
      onDisconnected?.(code, attempts);

      if (attempts > maxRetries) {
        onError?.(new Error(`Max WebSocket reconnection attempts (${maxRetries}) exceeded.`));
        return;
      }

      const delay = calculateBackoffDelay(attempts, initialDelayMs, maxDelayMs, backoffFactor);
      retryTimer = setTimeout(connect, delay);
    });
  };

  connect();

  return {
    close: () => {
      manuallyClosed = true;
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
        socket.close(1000, "Client closed");
      }
    },
    getAttemptCount: () => attempts,
    isConnected: () => connected
  };
}

const isEntrypoint =
  typeof process.argv[1] === "string" &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  const url = process.env.WS_URL ?? "ws://127.0.0.1:4001";
  const token = process.env.WS_CLIENT_TOKEN ?? "";

  if (!token) {
    console.error("Set WS_CLIENT_TOKEN to a valid StockControl session token before running the client.");
    process.exit(1);
  }

  const client = connectLowStockClient({
    url,
    token,
    onConnected: () => console.info(`Connected to low-stock WebSocket at ${url}`),
    onDisconnected: (code, attempt) =>
      console.warn(`WebSocket disconnected (code=${code}). Reconnect attempt ${attempt}...`),
    onError: (err) => console.error("WebSocket client error:", err.message),
    onAlert: (alert) => console.info("Low-stock alert received:", alert)
  });

  process.on("SIGINT", () => {
    client.close();
    process.exit(0);
  });
}
