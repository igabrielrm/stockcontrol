import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";
import { z } from "zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PROTO_PATH = path.join(__dirname, "inventory.proto");

const skuSchema = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/);

export interface DemoStockEntry {
  sku: string;
  stock: number;
  minimum_stock: number;
}

const DEMO_STOCK: Record<string, DemoStockEntry> = {
  "ELEC-001": { sku: "ELEC-001", stock: 12, minimum_stock: 4 },
  "OFF-002": { sku: "OFF-002", stock: 3, minimum_stock: 5 },
  "ACC-003": { sku: "ACC-003", stock: 25, minimum_stock: 6 }
};

export function loadInventoryProto() {
  const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
    keepCase: true,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true
  });
  return grpc.loadPackageDefinition(packageDefinition) as unknown as {
    stockcontrol: {
      inventory: {
        v1: {
          InventoryService: grpc.ServiceClientConstructor & {
            service: grpc.ServiceDefinition;
          };
        };
      };
    };
  };
}

export function createGrpcInventoryServer(address = "127.0.0.1:50051") {
  const proto = loadInventoryProto();
  const server = new grpc.Server();

  server.addService(proto.stockcontrol.inventory.v1.InventoryService.service, {
    GetStock(
      call: grpc.ServerUnaryCall<{ sku?: string }, DemoStockEntry>,
      callback: grpc.sendUnaryData<DemoStockEntry>
    ) {
      const parsed = skuSchema.safeParse(call.request?.sku ?? "");
      if (!parsed.success) {
        callback({
          code: grpc.status.INVALID_ARGUMENT,
          message: "SKU must be an alphanumeric identifier (1-64 characters)."
        });
        return;
      }

      const normalizedSku = parsed.data.toUpperCase();
      const record = DEMO_STOCK[normalizedSku];
      if (!record) {
        callback({
          code: grpc.status.NOT_FOUND,
          message: `Demo SKU '${normalizedSku}' not found.`
        });
        return;
      }

      callback(null, record);
    }
  });

  return {
    server,
    start: () =>
      new Promise<{ port: number; address: string }>((resolve, reject) => {
        server.bindAsync(address, grpc.ServerCredentials.createInsecure(), (err, boundPort) => {
          if (err) {
            reject(err);
            return;
          }
          const host = address.split(":")[0] || "127.0.0.1";
          resolve({ port: boundPort, address: `${host}:${boundPort}` });
        });
      }),
    stop: () =>
      new Promise<void>((resolve) => {
        server.tryShutdown(() => resolve());
      })
  };
}

const isEntrypoint =
  typeof process.argv[1] === "string" &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  const port = process.env.GRPC_PORT ?? "50051";
  const grpcServer = createGrpcInventoryServer(`127.0.0.1:${port}`);
  grpcServer
    .start()
    .then(({ address }) => {
      console.info(`gRPC InventoryService listening on ${address}`);
    })
    .catch((err) => {
      console.error("Failed to start gRPC server:", err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
