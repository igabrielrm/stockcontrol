import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const BASE_URL = process.env.APP_URL || "http://localhost:3000";

function loadEnvInMemory(envPath) {
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function extractSessionCookie(response) {
  const setCookies =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [response.headers.get("set-cookie")].filter(Boolean);

  for (const cookieHeader of setCookies) {
    const firstPart = cookieHeader.split(";")[0]?.trim();
    if (firstPart && firstPart.startsWith("stockcontrol_session=")) {
      return firstPart;
    }
  }
  throw new Error("Session cookie was not returned by /api/auth/login.");
}

async function apiRequest(pathname, { method = "GET", cookie, body } = {}) {
  const headers = {
    Origin: BASE_URL
  };
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const response = await fetch(`${BASE_URL}${pathname}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const payload = await response.json().catch(() => null);
  return { status: response.status, payload };
}

async function main() {
  loadEnvInMemory(path.resolve(process.cwd(), ".env"));

  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!adminPassword) {
    throw new Error("SEED_ADMIN_PASSWORD must be set in .env or environment.");
  }

  const prisma = new PrismaClient();
  let tempCategoryId = null;
  let tempProductId = null;

  try {
    // 1. Authenticate as seeded admin
    const loginRes = await apiRequest("/api/auth/login", {
      method: "POST",
      body: {
        email: "admin@uce.edu.ec",
        password: adminPassword
      }
    });
    assert.equal(loginRes.status, 200, "Admin login should succeed with 200.");
    const cookie = extractSessionCookie(
      await fetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: {
          Origin: BASE_URL,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: "admin@uce.edu.ec",
          password: adminPassword
        })
      })
    );

    // 2. Rejects userId in request body (400 VALIDATION_ERROR)
    const spoofRes = await apiRequest("/api/movements", {
      method: "POST",
      cookie,
      body: {
        productId: "non-existent-id",
        type: "IN",
        quantity: 1,
        reason: "Spoofed userId test",
        userId: "malicious-user-id"
      }
    });
    assert.equal(spoofRes.status, 400);
    assert.equal(spoofRes.payload?.error?.code, "VALIDATION_ERROR");
    console.log("1) Rejected userId in request body with 400 VALIDATION_ERROR.");

    // 3. Create temporary category + temporary product (stock: 5)
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const category = await prisma.category.create({
      data: {
        name: `Temp Concurrency Category ${suffix}`,
        description: "Temporary category for movement concurrency test."
      }
    });
    tempCategoryId = category.id;

    const product = await prisma.product.create({
      data: {
        sku: `TMP-${suffix}`,
        name: `Temp Concurrency Product ${suffix}`,
        price: "10.00",
        stock: 5,
        minStock: 2,
        categoryId: category.id
      }
    });
    tempProductId = product.id;
    console.log("2) Created temporary category and product with initial stock 5.");

    // 4. Perform IN (+3 -> 8), OUT (-2 -> 6), ADJUSTMENT (-1 -> 5)
    const inRes = await apiRequest("/api/movements", {
      method: "POST",
      cookie,
      body: {
        productId: tempProductId,
        type: "IN",
        quantity: 3,
        reason: "Test IN +3"
      }
    });
    assert.equal(inRes.status, 201);
    assert.equal(inRes.payload?.meta?.updatedStock, 8);
    assert.equal(inRes.payload?.data?.user?.email, "admin@uce.edu.ec");

    const outRes = await apiRequest("/api/movements", {
      method: "POST",
      cookie,
      body: {
        productId: tempProductId,
        type: "OUT",
        quantity: 2,
        reason: "Test OUT -2"
      }
    });
    assert.equal(outRes.status, 201);
    assert.equal(outRes.payload?.meta?.updatedStock, 6);
    assert.equal(outRes.payload?.data?.user?.email, "admin@uce.edu.ec");

    const adjRes = await apiRequest("/api/movements", {
      method: "POST",
      cookie,
      body: {
        productId: tempProductId,
        type: "ADJUSTMENT",
        quantity: -1,
        reason: "Test ADJUSTMENT -1"
      }
    });
    assert.equal(adjRes.status, 201);
    assert.equal(adjRes.payload?.meta?.updatedStock, 5);
    assert.equal(adjRes.payload?.data?.user?.email, "admin@uce.edu.ec");
    console.log("3) Verified IN (+3 -> 8), OUT (-2 -> 6), ADJUSTMENT (-1 -> 5) and session actor.");

    // 5. Reject OUT larger than stock (quantity: 10 -> 409 INSUFFICIENT_STOCK)
    const overOutRes = await apiRequest("/api/movements", {
      method: "POST",
      cookie,
      body: {
        productId: tempProductId,
        type: "OUT",
        quantity: 10,
        reason: "Test excessive OUT"
      }
    });
    assert.equal(overOutRes.status, 409);
    assert.equal(overOutRes.payload?.error?.code, "INSUFFICIENT_STOCK");

    const productAfterOverOut = await prisma.product.findUnique({
      where: { id: tempProductId },
      select: { stock: true }
    });
    assert.equal(productAfterOverOut?.stock, 5);
    console.log("4) Rejected excessive OUT (10 > 5) with 409 INSUFFICIENT_STOCK; stock stayed 5.");

    // 6. Concurrency test: 2 simultaneous OUT of 4 when stock is 5
    const [concurrentA, concurrentB] = await Promise.all([
      apiRequest("/api/movements", {
        method: "POST",
        cookie,
        body: {
          productId: tempProductId,
          type: "OUT",
          quantity: 4,
          reason: "Concurrent OUT A"
        }
      }),
      apiRequest("/api/movements", {
        method: "POST",
        cookie,
        body: {
          productId: tempProductId,
          type: "OUT",
          quantity: 4,
          reason: "Concurrent OUT B"
        }
      })
    ]);

    const concurrentStatuses = [concurrentA.status, concurrentB.status].sort(
      (a, b) => a - b
    );
    assert.deepEqual(
      concurrentStatuses,
      [201, 409],
      "Exactly one concurrent OUT must succeed (201) and one must fail (409)."
    );

    const winner = concurrentA.status === 201 ? concurrentA : concurrentB;
    const loser = concurrentA.status === 409 ? concurrentA : concurrentB;
    assert.equal(winner.payload?.meta?.updatedStock, 1);
    assert.equal(loser.payload?.error?.code, "INSUFFICIENT_STOCK");
    console.log("5) Concurrency guard passed: 1 succeeded (stock -> 1) and 1 returned 409 INSUFFICIENT_STOCK.");

    // 7. Rollback check: GET /api/movements?productId=...&pageSize=20
    const listRes = await apiRequest(
      `/api/movements?productId=${encodeURIComponent(tempProductId)}&pageSize=20`,
      { cookie }
    );
    assert.equal(listRes.status, 200);
    const movements = listRes.payload?.data ?? [];
    assert.equal(
      movements.length,
      4,
      "Expected 4 committed movements (3 sequential + 1 concurrent winner; 0 from rejected calls)."
    );
    const reasons = new Set(movements.map((m) => m.reason));
    assert.equal(reasons.has("Test excessive OUT"), false);
    console.log("6) Rollback check passed: 4 committed movements found, 0 from rejected calls.");
  } finally {
    if (tempProductId) {
      await prisma.movement.deleteMany({ where: { productId: tempProductId } });
      await prisma.product.deleteMany({ where: { id: tempProductId } });
    }
    if (tempCategoryId) {
      await prisma.category.deleteMany({ where: { id: tempCategoryId } });
    }
    await prisma.$disconnect();
    console.log("7) Cleaned up temporary movements, product, and category.");
  }
}

main().catch((error) => {
  console.error("Test failed:", error);
  process.exitCode = 1;
});
