import { pathToFileURL } from "node:url";
import * as grpc from "@grpc/grpc-js";
import { loadInventoryProto, type DemoStockEntry } from "./server";

export function queryGrpcStock(address: string, sku: string): Promise<DemoStockEntry> {
  const proto = loadInventoryProto();
  const Client = proto.stockcontrol.inventory.v1.InventoryService;
  const client = new Client(address, grpc.credentials.createInsecure()) as unknown as {
    GetStock: (
      request: { sku: string },
      callback: (err: grpc.ServiceError | null, response?: DemoStockEntry) => void
    ) => void;
    close: () => void;
  };

  return new Promise((resolve, reject) => {
    client.GetStock({ sku }, (err, response) => {
      client.close();
      if (err) {
        reject(err);
        return;
      }
      if (!response) {
        reject(new Error("Empty gRPC response."));
        return;
      }
      resolve(response);
    });
  });
}

const isEntrypoint =
  typeof process.argv[1] === "string" &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  const address = process.env.GRPC_ADDRESS ?? "127.0.0.1:50051";
  const sku = process.argv[2] ?? "ELEC-001";

  queryGrpcStock(address, sku)
    .then((result) => {
      console.info("gRPC GetStock response:", result);
    })
    .catch((err) => {
      console.error("gRPC GetStock error:", err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
