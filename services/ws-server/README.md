# WebSocket Low-Stock Alert Service

Standalone WebSocket server (`server.ts`) and reconnecting client (`client.ts`) for StockControl `inventory.low_stock` alerts.

## Security & Architecture Guarantees

- **Authenticated upgrades:** WebSocket clients must present a valid StockControl HMAC session token via `Authorization: Bearer <token>`, the `stockcontrol_session` cookie, or `?token=<token>`. Unauthenticated requests are rejected with `401 Unauthorized` before upgrade.
- **Post-commit publishing:** Alerts are published to `POST /publish` (authenticated via `x-ws-publish-secret`) **only after** the Prisma inventory transaction commits.
- **Minimal payload:** Broadcasts `inventory.low_stock` with only `productId`, `sku`, `stock`, `minStock`, and `timestamp` (UTC ISO 8601). No user or supplier credentials are exposed.
- **Reconnect & backoff:** `connectLowStockClient` uses exponential backoff (`initialDelayMs=250`, `backoffFactor=2`, `maxDelayMs=10000`, `maxRetries=10`) and stops cleanly on `close()`.

## Running Standalone

1. Set environment variables (at least 32 characters for secrets):
   - `AUTH_SECRET` — shared session signing secret
   - `WS_PUBLISH_SECRET` — secret used by Next.js backend to publish alerts (defaults to `AUTH_SECRET` if omitted)
   - `WS_PORT` — optional port (default `4001`)

2. Start the server:

```bash
npx tsx services/ws-server/server.ts
```

3. Connect a client with a valid session token:

```bash
WS_CLIENT_TOKEN="<session_token>" npx tsx services/ws-server/client.ts
```

4. Check health:

```bash
curl http://127.0.0.1:4001/health
```
