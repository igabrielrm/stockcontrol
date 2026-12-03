# SOAP Inventory Demo

Standalone SOAP service (`server.ts`) and client (`client.ts`) implementing `InventoryService.GetStock` from [`inventory.wsdl`](./inventory.wsdl).

## Features

- Runs independently from Next.js on `http://127.0.0.1:4002/soap/inventory` (configurable via `SOAP_PORT`).
- Serves the WSDL contract at `http://127.0.0.1:4002/soap/inventory?wsdl`.
- Validates incoming `sku` values and returns SOAP Faults for invalid or unknown SKUs.
- Uses non-production demo stock data (`ELEC-001`, `OFF-002`, `ACC-003`).

## Running & Verifying

1. Start the standalone SOAP server:

```bash
npx tsx services/soap-demo/server.ts
```

2. In another terminal, query a demo SKU with the SOAP client:

```bash
npx tsx services/soap-demo/client.ts ELEC-001
```

Expected output:

```text
SOAP GetStock response: { sku: 'ELEC-001', stock: 12, minimumStock: 4 }
```
