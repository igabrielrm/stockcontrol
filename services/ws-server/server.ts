import { createHmac, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { pathToFileURL } from "node:url";
import { WebSocket, WebSocketServer } from "ws";
import { z } from "zod";
import { SESSION_COOKIE, verifySessionToken } from "../../src/lib/auth/session";

export const LOW_STOCK_EVENT_NAME = "inventory.low_stock" as const;

export const lowStockAlertSchema = z
  .object({
    productId: z.string().min(1).max(128),
    sku: z.string().min(1).max(64),
    stock: z.number().int().min(0),
    minStock: z.number().int().min(0),
    timestamp: z.string().datetime().optional()
  })
  .strict();

export type LowStockAlertInput = z.infer<typeof lowStockAlertSchema>;

export interface LowStockEventMessage {
  event: typeof LOW_STOCK_EVENT_NAME;
  data: {
    productId: string;
    sku: string;
    stock: number;
    minStock: number;
    timestamp: string;
  };
}

export interface LowStockWsServerOptions {
  authSecret: string;
  publishSecret: string;
  port?: number;
  host?: string;
}

function extractToken(req: IncomingMessage): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }

  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    for (const part of cookieHeader.split(";")) {
      const [rawName, ...rest] = part.trim().split("=");
      if (rawName === SESSION_COOKIE) {
        const value = rest.join("=");
        if (value) return decodeURIComponent(value);
      }
    }
  }

  if (req.url) {
    try {
      const url = new URL(req.url, "http://localhost");
      const queryToken = url.searchParams.get("token");
      if (queryToken) return queryToken;
    } catch {
      return null;
    }
  }

  return null;
}

function verifyPublishSecret(supplied: string, expected: string): boolean {
  const suppliedDigest = createHmac("sha256", "ws-publish").update(supplied).digest();
  const expectedDigest = createHmac("sha256", "ws-publish").update(expected).digest();
  return timingSafeEqual(suppliedDigest, expectedDigest);
}

export function createLowStockWsServer(options: LowStockWsServerOptions): {
  server: Server;
  wss: WebSocketServer;
  broadcastLowStock: (payload: LowStockAlertInput) => number;
  start: () => Promise<{ port: number; host: string }>;
  stop: () => Promise<void>;
} {
  const { authSecret, publishSecret, port = 4001, host = "127.0.0.1" } = options;

  if (!authSecret || authSecret.length < 32 || authSecret.includes("replace-with")) {
    throw new Error("AUTH_SECRET must be at least 32 characters to run the WebSocket server.");
  }
  if (!publishSecret || publishSecret.length < 32 || publishSecret.includes("replace-with")) {
    throw new Error("WS_PUBLISH_SECRET must be at least 32 characters to run the WebSocket server.");
  }

  const wss = new WebSocketServer({ noServer: true });

  function broadcastLowStock(payload: LowStockAlertInput): number {
    const message: LowStockEventMessage = {
      event: LOW_STOCK_EVENT_NAME,
      data: {
        productId: payload.productId,
        sku: payload.sku,
        stock: payload.stock,
        minStock: payload.minStock,
        timestamp: payload.timestamp ?? new Date().toISOString()
      }
    };

    const serialized = JSON.stringify(message);
    let delivered = 0;
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(serialized);
        delivered += 1;
      }
    }

    console.info("Broadcasted low-stock alert.", {
      event: LOW_STOCK_EVENT_NAME,
      productId: message.data.productId,
      sku: message.data.sku,
      stock: message.data.stock,
      minStock: message.data.minStock,
      clientsNotified: delivered
    });

    return delivered;
  }

  const server = createServer(async (req, res) => {
    const reqUrl = req.url?.split("?")[0] ?? "/";

    if (req.method === "GET" && reqUrl === "/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ status: "ok", clients: wss.clients.size }));
      return;
    }

    if (req.method === "POST" && reqUrl === "/publish") {
      const suppliedSecret = req.headers["x-ws-publish-secret"];
      if (typeof suppliedSecret !== "string" || !verifyPublishSecret(suppliedSecret, publishSecret)) {
        res.writeHead(401, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: { code: "UNAUTHORIZED", message: "Invalid publish secret." } }));
        return;
      }

      const chunks: Buffer[] = [];
      let totalBytes = 0;
      for await (const chunk of req) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        totalBytes += buf.length;
        if (totalBytes > 16_384) {
          res.writeHead(413, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: { code: "PAYLOAD_TOO_LARGE", message: "Alert payload too large." } }));
          return;
        }
        chunks.push(buf);
      }

      let body: unknown;
      try {
        body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      } catch {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: { code: "INVALID_JSON", message: "Body must be valid JSON." } }));
        return;
      }

      const parsed = lowStockAlertSchema.safeParse(body);
      if (!parsed.success) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: { code: "VALIDATION_ERROR", message: "Invalid low-stock payload." } }));
        return;
      }

      const clientsNotified = broadcastLowStock(parsed.data);
      res.writeHead(202, { "content-type": "application/json" });
      res.end(JSON.stringify({ data: { published: true, clientsNotified } }));
      return;
    }

    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: { code: "NOT_FOUND", message: "Route not found." } }));
  });

  server.on("upgrade", async (req, socket, head) => {
    const token = extractToken(req);
    if (!token) {
      socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
      socket.destroy();
      return;
    }

    const session = await verifySessionToken(token, authSecret);
    if (!session) {
      socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit("connection", ws, req);
    });
  });

  return {
    server,
    wss,
    broadcastLowStock,
    start: () =>
      new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, host, () => {
          server.off("error", reject);
          const addr = server.address();
          const boundPort = typeof addr === "object" && addr ? addr.port : port;
          resolve({ port: boundPort, host });
        });
      }),
    stop: () =>
      new Promise((resolve, reject) => {
        for (const client of wss.clients) {
          client.close(1001, "Server shutting down");
        }
        wss.close(() => {
          server.close((err) => {
            if (err) reject(err);
            else resolve();
          });
        });
      })
  };
}

const isEntrypoint =
  typeof process.argv[1] === "string" &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  const authSecret = process.env.AUTH_SECRET ?? "";
  const publishSecret = process.env.WS_PUBLISH_SECRET ?? authSecret;
  const port = Number(process.env.WS_PORT ?? 4001);

  const wsServer = createLowStockWsServer({ authSecret, publishSecret, port });
  wsServer
    .start()
    .then(({ host, port: boundPort }) => {
      console.info(`Low-stock WebSocket server listening on ws://${host}:${boundPort}`);
    })
    .catch((error) => {
      console.error("Failed to start WebSocket server:", error instanceof Error ? error.message : error);
      process.exit(1);
    });
}
