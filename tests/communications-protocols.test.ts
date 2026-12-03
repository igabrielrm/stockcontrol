import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { createGrpcInventoryServer } from "../services/grpc-demo/server";
import { queryGrpcStock } from "../services/grpc-demo/client";
import { createSoapInventoryServer } from "../services/soap-demo/server";
import { querySoapStock } from "../services/soap-demo/client";
import { POST as graphqlPost } from "../src/app/api/graphql/route";
import {
  executeInventoryGraphql,
  type GraphqlProductRecord,
  type InventoryGraphqlGateway
} from "../src/lib/graphql/inventory";

test("GraphQL route rejects unauthenticated requests and enforces role checks on movements", async () => {
  process.env.AUTH_SECRET = "test_graphql_auth_secret_at_least_32_chars";

  const unauthRes = await graphqlPost(
    new NextRequest("http://localhost:3000/api/graphql", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: "{ products { id sku stock } }" })
    })
  );
  assert.equal(unauthRes.status, 401);

  const products: GraphqlProductRecord[] = [
    {
      id: "prod_1",
      sku: "ELEC-001",
      name: "USB Keyboard",
      stock: 5,
      minStock: 3,
      price: 29.5,
      lowStock: false,
      category: { id: "cat_1", name: "Electronics" }
    }
  ];

  const gateway: InventoryGraphqlGateway = {
    async listProducts() {
      return products;
    },
    async getProductBySku(sku) {
      return products.find((p) => p.sku === sku) ?? null;
    },
    async createMovement({ productId, type, quantity, reason, userId }) {
      const target = products.find((p) => p.id === productId);
      if (!target) throw new Error("PRODUCT_NOT_FOUND");
      const delta = type === "OUT" ? -quantity : quantity;
      target.stock += delta;
      target.lowStock = target.stock <= target.minStock;
      return {
        id: "mov_1",
        type,
        quantity,
        reason,
        productId,
        userId,
        createdAt: new Date().toISOString(),
        product: { ...target }
      };
    }
  };

  const alerts: Array<{ sku: string; stock: number }> = [];

  // Query products as OPERATOR
  const queryResult = await executeInventoryGraphql({
    query: `query { product(sku: "ELEC-001") { id sku stock lowStock } }`,
    session: { sub: "op_1", role: "OPERATOR", exp: Math.floor(Date.now() / 1000) + 3600 },
    gateway
  });
  assert.equal(queryResult.errors, undefined);
  assert.deepEqual(
    { ...(queryResult.data as { product: { id: string; sku: string; stock: number; lowStock: boolean } }).product },
    {
      id: "prod_1",
      sku: "ELEC-001",
      stock: 5,
      lowStock: false
    }
  );

  // OPERATOR cannot perform ADJUSTMENT
  const forbiddenMutation = await executeInventoryGraphql({
    query: `mutation { createMovement(input: { productId: "prod_1", type: ADJUSTMENT, quantity: -1, reason: "Audit" }) { id } }`,
    session: { sub: "op_1", role: "OPERATOR", exp: Math.floor(Date.now() / 1000) + 3600 },
    gateway
  });
  assert.ok(forbiddenMutation.errors?.[0]?.message.startsWith("FORBIDDEN_ROLE:"));

  // OPERATOR can perform OUT and triggers low-stock alert when stock <= minStock
  const outMutation = await executeInventoryGraphql({
    query: `mutation { createMovement(input: { productId: "prod_1", type: OUT, quantity: 3, reason: "Order" }) { id userId product { stock lowStock } } }`,
    session: { sub: "op_1", role: "OPERATOR", exp: Math.floor(Date.now() / 1000) + 3600 },
    gateway,
    notifyLowStock: async (alert) => {
      alerts.push({ sku: alert.sku, stock: alert.stock });
      return true;
    }
  });
  assert.equal(outMutation.errors, undefined);
  assert.deepEqual(alerts, [{ sku: "ELEC-001", stock: 2 }]);
});

test("gRPC standalone server and client return demo stock and validate SKUs", async () => {
  const grpcServer = createGrpcInventoryServer("127.0.0.1:0");
  const { address } = await grpcServer.start();

  try {
    const stock = await queryGrpcStock(address, "ELEC-001");
    assert.deepEqual(stock, { sku: "ELEC-001", stock: 12, minimum_stock: 4 });

    await assert.rejects(() => queryGrpcStock(address, ""), /INVALID_ARGUMENT|SKU must be/);
    await assert.rejects(() => queryGrpcStock(address, "UNKNOWN-999"), /NOT_FOUND|not found/);
  } finally {
    await grpcServer.stop();
  }
});

test("SOAP standalone server and client serve WSDL and handle GetStock", async () => {
  const soapServer = createSoapInventoryServer(0, "127.0.0.1");
  const { wsdlUrl, endpointUrl } = await soapServer.start();

  try {
    const stock = await querySoapStock(wsdlUrl, "ELEC-001", endpointUrl);
    assert.deepEqual(stock, { sku: "ELEC-001", stock: 12, minimumStock: 4 });

    await assert.rejects(() => querySoapStock(wsdlUrl, "UNKNOWN-999", endpointUrl));
  } finally {
    await soapServer.stop();
  }
});
