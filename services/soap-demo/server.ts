import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as soap from "soap";
import { z } from "zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const WSDL_PATH = path.join(__dirname, "inventory.wsdl");

const skuSchema = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/);

export interface SoapStockResult {
  sku: string;
  stock: number;
  minimumStock: number;
}

const DEMO_STOCK: Record<string, SoapStockResult> = {
  "ELEC-001": { sku: "ELEC-001", stock: 12, minimumStock: 4 },
  "OFF-002": { sku: "OFF-002", stock: 3, minimumStock: 5 },
  "ACC-003": { sku: "ACC-003", stock: 25, minimumStock: 6 }
};

export function createSoapInventoryServer(port = 4002, host = "127.0.0.1") {
  const wsdlXml = readFileSync(WSDL_PATH, "utf8");
  const httpServer = createServer((req, res) => {
    if (req.url === "/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ status: "ok" }));
      return;
    }
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("Not Found");
  });

  const serviceDefinition = {
    InventoryService: {
      InventorySoapPort: {
        GetStock(args: { sku?: string }): SoapStockResult {
          const parsed = skuSchema.safeParse(args?.sku ?? "");
          if (!parsed.success) {
            throw {
              Fault: {
                Code: { Value: "soap:Client" },
                Reason: { Text: "SKU must be an alphanumeric identifier (1-64 characters)." }
              }
            };
          }

          const normalizedSku = parsed.data.toUpperCase();
          const record = DEMO_STOCK[normalizedSku];
          if (!record) {
            throw {
              Fault: {
                Code: { Value: "soap:Client" },
                Reason: { Text: `Demo SKU '${normalizedSku}' not found.` }
              }
            };
          }

          return record;
        }
      }
    }
  };

  return {
    httpServer,
    start: () =>
      new Promise<{ port: number; wsdlUrl: string; endpointUrl: string }>((resolve, reject) => {
        httpServer.once("error", reject);
        httpServer.listen(port, host, () => {
          httpServer.off("error", reject);
          const addr = httpServer.address();
          const boundPort = typeof addr === "object" && addr ? addr.port : port;
          soap.listen(httpServer, "/soap/inventory", serviceDefinition, wsdlXml);
          const endpointUrl = `http://${host}:${boundPort}/soap/inventory`;
          resolve({
            port: boundPort,
            endpointUrl,
            wsdlUrl: `${endpointUrl}?wsdl`
          });
        });
      }),
    stop: () =>
      new Promise<void>((resolve, reject) => {
        httpServer.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      })
  };
}

const isEntrypoint =
  typeof process.argv[1] === "string" &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  const port = Number(process.env.SOAP_PORT ?? 4002);
  const soapServer = createSoapInventoryServer(port);
  soapServer
    .start()
    .then(({ wsdlUrl }) => {
      console.info(`SOAP InventoryService listening; WSDL available at ${wsdlUrl}`);
    })
    .catch((err) => {
      console.error("Failed to start SOAP server:", err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
