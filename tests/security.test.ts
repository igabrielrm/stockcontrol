import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { compare, hash } from "bcryptjs";
import { NextRequest } from "next/server";
import { middleware } from "../middleware";
import { POST as loginPost } from "../src/app/api/auth/login/route";
import { POST as webhookPost } from "../src/app/api/webhooks/supplier/route";
import { hasTrustedOrigin } from "../src/lib/auth/origin";
import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  verifySessionToken
} from "../src/lib/auth/session";

const TEST_SECRET = "test-secret-key-with-at-least-32-characters";
const TEST_WEBHOOK_SECRET = "test-webhook-secret-with-at-least-32-chars";

test("SEG-01: bcrypt hashes passwords and rejects wrong credentials", async () => {
  const digest = await hash("StrongPass2026!", 10);
  assert.notEqual(digest, "StrongPass2026!");
  assert.equal(await compare("StrongPass2026!", digest), true);
  assert.equal(await compare("WrongPassword!", digest), false);
});

test("SEG-02: session tokens verify, reject tampering, and expire", async () => {
  const now = 1_700_000_000_000;
  const token = await createSessionToken({ sub: "user_1", role: "OPERATOR" }, TEST_SECRET, now);
  const valid = await verifySessionToken(token, TEST_SECRET, now + 1000);
  assert.deepEqual({ sub: valid?.sub, role: valid?.role }, { sub: "user_1", role: "OPERATOR" });

  const tampered = `${token.slice(0, -1)}x`;
  assert.equal(await verifySessionToken(tampered, TEST_SECRET, now + 1000), null);
  assert.equal(await verifySessionToken(token, TEST_SECRET, now + (SESSION_TTL_SECONDS + 1) * 1000), null);
  await assert.rejects(() => createSessionToken({ sub: "u", role: "ADMIN" }, "short"));
});

test("SEG-03: middleware enforces session and ADMIN role on protected routes", async () => {
  process.env.AUTH_SECRET = TEST_SECRET;
  const anon = await middleware(new NextRequest("http://localhost:3000/dashboard"));
  assert.equal(anon.status, 307);
  assert.match(anon.headers.get("location") ?? "", /\/login\?next=%2Fdashboard/);

  const operatorToken = await createSessionToken({ sub: "op_1", role: "OPERATOR" }, TEST_SECRET);
  const opUsers = await middleware(
    new NextRequest("http://localhost:3000/dashboard/users", {
      headers: { cookie: `${SESSION_COOKIE}=${operatorToken}` }
    })
  );
  assert.equal(opUsers.status, 307);
  assert.match(opUsers.headers.get("location") ?? "", /unauthorized=1/);

  const opCatWrite = await middleware(
    new NextRequest("http://localhost:3000/api/categories", {
      method: "POST",
      headers: { cookie: `${SESSION_COOKIE}=${operatorToken}` }
    })
  );
  assert.equal(opCatWrite.status, 403);

  const adminToken = await createSessionToken({ sub: "adm_1", role: "ADMIN" }, TEST_SECRET);
  const adminCatWrite = await middleware(
    new NextRequest("http://localhost:3000/api/categories", {
      method: "POST",
      headers: { cookie: `${SESSION_COOKIE}=${adminToken}` }
    })
  );
  assert.equal(adminCatWrite.status, 200);
});

test("SEG-04 & SEG-06: origin guard and login input validation reject bad requests", async () => {
  process.env.AUTH_SECRET = TEST_SECRET;
  process.env.APP_URL = "http://localhost:3000";

  const badOriginReq = new NextRequest("http://localhost:3000/api/auth/login", {
    method: "POST",
    headers: { origin: "https://evil.example" }
  });
  assert.equal(hasTrustedOrigin(badOriginReq), false);
  assert.equal((await loginPost(badOriginReq)).status, 403);

  const badBodyReq = new NextRequest("http://localhost:3000/api/auth/login", {
    method: "POST",
    headers: { origin: "http://localhost:3000", "content-type": "application/json" },
    body: JSON.stringify({ email: "not-an-email", password: "short" })
  });
  assert.equal((await loginPost(badBodyReq)).status, 400);
});

test("SEG-04 & SEG-08: supplier webhook verifies HMAC-SHA256 and strict schema", async () => {
  const prevDbUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "";
  process.env.SUPPLIER_WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;
  const validBody = JSON.stringify({
    eventId: "evt_001",
    event: "supplier.restock",
    supplierId: "sup_1",
    productSku: "SKU-100",
    quantity: 5
  });
  const sign = (body: string) =>
    `sha256=${createHmac("sha256", TEST_WEBHOOK_SECRET).update(body).digest("hex")}`;

  try {
    const badSigRes = await webhookPost(
      new Request("http://localhost:3000/api/webhooks/supplier", {
        method: "POST",
        headers: { "x-supplier-signature": "sha256=invalid" },
        body: validBody
      })
    );
    assert.equal(badSigRes.status, 401);

    const invalidPayload = JSON.stringify({
      eventId: "evt_002",
      event: "supplier.restock",
      supplierId: "sup_1",
      productSku: "SKU-100",
      quantity: -3
    });
    const badSchemaRes = await webhookPost(
      new Request("http://localhost:3000/api/webhooks/supplier", {
        method: "POST",
        headers: { "x-supplier-signature": sign(invalidPayload) },
        body: invalidPayload
      })
    );
    assert.equal(badSchemaRes.status, 400);

    const okRes = await webhookPost(
      new Request("http://localhost:3000/api/webhooks/supplier", {
        method: "POST",
        headers: { "x-supplier-signature": sign(validBody) },
        body: validBody
      })
    );
    assert.equal(okRes.status, 202);
  } finally {
    if (prevDbUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = prevDbUrl;
    }
  }
});

test("SEG-07: gitignore excludes .env and .env.example has placeholders only", () => {
  const gitignore = readFileSync(".gitignore", "utf8");
  const envExample = readFileSync(".env.example", "utf8");
  assert.match(gitignore, /^\.env$/m);
  assert.doesNotMatch(envExample, /StockControlSI7|whsec_stockcontrol|AdminStock2026/);
});
