# gRPC Inventory Demo

Standalone gRPC server (`server.ts`) and client (`client.ts`) implementing `stockcontrol.inventory.v1.InventoryService` from [`inventory.proto`](./inventory.proto).

## Features

- Runs completely independently from Next.js on `127.0.0.1:50051` (configurable via `GRPC_PORT`).
- Validates incoming `sku` values (`INVALID_ARGUMENT` for invalid input, `NOT_FOUND` for unknown SKUs).
- Uses non-production demo stock data (`ELEC-001`, `OFF-002`, `ACC-003`).

## Generating Static TypeScript/JS Stubs (Optional)

Runtime loading is handled dynamically via `@grpc/proto-loader`. To generate static stubs with `grpc-tools` / `protoc`:

```bash
npx grpc_tools_node_protoc \
  --js_out=import_style=commonjs,binary:./services/grpc-demo/generated \
  --grpc_out=grpc_js:./services/grpc-demo/generated \
  --proto_path=./services/grpc-demo \
  ./services/grpc-demo/inventory.proto
```

## Running & Verifying

1. Start the standalone gRPC server:

```bash
npx tsx services/grpc-demo/server.ts
```

2. In another terminal, query a demo SKU with the client:

```bash
npx tsx services/grpc-demo/client.ts ELEC-001
```

Expected output:

```text
gRPC GetStock response: { sku: 'ELEC-001', stock: 12, minimum_stock: 4 }
```
