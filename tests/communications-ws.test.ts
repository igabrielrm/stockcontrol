import assert from "node:assert/strict";
import test from "node:test";
import { WebSocket } from "ws";
import { createLowStockWsServer, type LowStockEventMessage } from "../services/ws-server/server";
import { calculateBackoffDelay, connectLowStockClient } from "../services/ws-server/client";
import { createSessionToken } from "../src/lib/auth/session";
import { publishLowStockAlert } from "../src/lib/events/low-stock";

const TEST_AUTH_SECRET = "test_ws_auth_secret_at_least_32_characters_long";
const TEST_PUBLISH_SECRET = "test_ws_publish_secret_at_least_32_chars_long";

test("WebSocket server rejects unauthenticated clients and broadcasts authenticated low-stock alerts", async () => {
  const wsServer = createLowStockWsServer({
    authSecret: TEST_AUTH_SECRET,
    publishSecret: TEST_PUBLISH_SECRET,
    port: 0
  });
  const { port } = await wsServer.start();
  const baseHttp = `http://127.0.0.1:${port}`;
  const baseWs = `ws://127.0.0.1:${port}`;

  try {
    // 1. Unauthenticated WebSocket connection must fail with 401
    await assert.rejects(
      () =>
        new Promise<void>((resolve, reject) => {
          const client = new WebSocket(baseWs);
          client.once("open", () => {
            client.close();
            resolve();
          });
          client.once("error", reject);
        })
    );

    // 2. Authenticated WebSocket client connects and receives inventory.low_stock
    const token = await createSessionToken({ sub: "user_op_1", role: "OPERATOR" }, TEST_AUTH_SECRET);
    const receivedAlerts: LowStockEventMessage[] = [];

    const client = await new Promise<ReturnType<typeof connectLowStockClient>>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("Timed out waiting for WS connection")), 3000);
      const instance = connectLowStockClient({
        url: baseWs,
        token,
        onConnected: () => {
          clearTimeout(timeout);
          resolve(instance);
        },
        onAlert: (alert) => receivedAlerts.push(alert),
        onError: () => {}
      });
    });

    try {
      // 3. Unauthorized publish must be rejected with 401
      const unauthPublish = await fetch(`${baseHttp}/publish`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-ws-publish-secret": "wrong-secret"
        },
        body: JSON.stringify({
          productId: "prod_1",
          sku: "ELEC-001",
          stock: 2,
          minStock: 5
        })
      });
      assert.equal(unauthPublish.status, 401);

      // 4. Authorized publish broadcasts minimal payload
      const publishRes = await fetch(`${baseHttp}/publish`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-ws-publish-secret": TEST_PUBLISH_SECRET
        },
        body: JSON.stringify({
          productId: "prod_1",
          sku: "ELEC-001",
          stock: 2,
          minStock: 5
        })
      });
      assert.equal(publishRes.status, 202);

      await new Promise((r) => setTimeout(r, 100));
      assert.equal(receivedAlerts.length, 1);
      assert.equal(receivedAlerts[0].event, "inventory.low_stock");
      assert.deepEqual(Object.keys(receivedAlerts[0].data).sort(), [
        "minStock",
        "productId",
        "sku",
        "stock",
        "timestamp"
      ]);
      assert.equal(receivedAlerts[0].data.sku, "ELEC-001");
      assert.equal(receivedAlerts[0].data.stock, 2);
    } finally {
      client.close();
    }
  } finally {
    await wsServer.stop();
  }
});

test("WebSocket client reconnects with exponential backoff and publishLowStockAlert handles failures", async () => {
  assert.equal(calculateBackoffDelay(1, 100, 1000, 2), 100);
  assert.equal(calculateBackoffDelay(2, 100, 1000, 2), 200);
  assert.equal(calculateBackoffDelay(3, 100, 1000, 2), 400);
  assert.equal(calculateBackoffDelay(10, 100, 1000, 2), 1000);

  const wsServer = createLowStockWsServer({
    authSecret: TEST_AUTH_SECRET,
    publishSecret: TEST_PUBLISH_SECRET,
    port: 0
  });
  const { port } = await wsServer.start();
  const baseWs = `ws://127.0.0.1:${port}`;
  const token = await createSessionToken({ sub: "user_admin_1", role: "ADMIN" }, TEST_AUTH_SECRET);

  let connections = 0;
  let disconnectAttempts = 0;
  const client = connectLowStockClient({
    url: baseWs,
    token,
    initialDelayMs: 50,
    maxDelayMs: 200,
    maxRetries: 5,
    onConnected: () => {
      connections += 1;
    },
    onDisconnected: (_code, attempt) => {
      disconnectAttempts = attempt;
    },
    onAlert: () => {},
    onError: () => {}
  });

  await new Promise((r) => setTimeout(r, 150));
  assert.equal(connections, 1);

  // Stop and restart server on the same port to test reconnection
  await wsServer.stop();
  await new Promise((r) => setTimeout(r, 120));
  assert.ok(disconnectAttempts >= 1);

  const restartedServer = createLowStockWsServer({
    authSecret: TEST_AUTH_SECRET,
    publishSecret: TEST_PUBLISH_SECRET,
    port
  });
  await restartedServer.start();

  try {
    await new Promise((r) => setTimeout(r, 350));
    assert.ok(connections >= 2, `Expected client to reconnect, got ${connections} connections`);

    // Helper skips when stock > minStock
    process.env.WS_PUBLISH_URL = `http://127.0.0.1:${port}/publish`;
    process.env.WS_PUBLISH_SECRET = TEST_PUBLISH_SECRET;
    const skipped = await publishLowStockAlert({
      productId: "prod_2",
      sku: "ELEC-002",
      stock: 10,
      minStock: 3
    });
    assert.equal(skipped, false);

    // Helper publishes when stock <= minStock
    const sent = await publishLowStockAlert({
      productId: "prod_2",
      sku: "ELEC-002",
      stock: 3,
      minStock: 3
    });
    assert.equal(sent, true);
  } finally {
    client.close();
    await restartedServer.stop();
  }

  // Helper does not throw when server is down
  const failed = await publishLowStockAlert({
    productId: "prod_3",
    sku: "ELEC-003",
    stock: 1,
    minStock: 5
  });
  assert.equal(failed, false);
});
