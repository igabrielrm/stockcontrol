import { pathToFileURL } from "node:url";
import * as soap from "soap";
import type { SoapStockResult } from "./server";

export async function querySoapStock(
  wsdlUrl: string,
  sku: string,
  endpointOverride?: string
): Promise<SoapStockResult> {
  const client = await soap.createClientAsync(
    wsdlUrl,
    endpointOverride ? { endpoint: endpointOverride } : undefined
  );
  const [result] = (await client.GetStockAsync({ sku })) as [SoapStockResult];
  return {
    sku: String(result.sku),
    stock: Number(result.stock),
    minimumStock: Number(result.minimumStock)
  };
}

const isEntrypoint =
  typeof process.argv[1] === "string" &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  const wsdlUrl = process.env.SOAP_WSDL_URL ?? "http://127.0.0.1:4002/soap/inventory?wsdl";
  const sku = process.argv[2] ?? "ELEC-001";

  querySoapStock(wsdlUrl, sku)
    .then((result) => {
      console.info("SOAP GetStock response:", result);
    })
    .catch((err) => {
      console.error("SOAP GetStock error:", err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
