# REST API Contracts

Base URL: `http://localhost:3000/api`

## Conventions

- JSON request and response bodies use UTF-8.
- Timestamps are ISO 8601 UTC strings; IDs are CUID strings.
- Errors use `{ "error": { "code": "VALIDATION_ERROR", "message": "..." } }`.
- List queries use `page` (1-based, default 1) and `pageSize` (default 10, maximum 100).
- Paginated responses use `{ "data": [], "meta": { "page": 1, "pageSize": 10, "total": 0, "totalPages": 0 } }`.
- Every protected route validates the signed session and required role on the server.

## Authentication

| Method | Route | Behavior |
|---|---|---|
| POST | `/auth/login` | Accept `{ "email": "...", "password": "..." }`; sets the signed `httpOnly` session cookie. |
| POST | `/auth/logout` | Clears the session cookie. |

Responses: 200 on success, 400 on invalid JSON/input, 401 on invalid credentials, 403 on a disallowed origin, 503 when auth or its database dependency is unavailable.

## Products

| Method | Route | Behavior |
|---|---|---|
| GET | `/products?page=1&pageSize=10&search=&categoryId=` | Search, filter, and paginate. |
| POST | `/products` | Create a product. |

Create body:

```json
{
  "sku": "ELEC-001",
  "name": "USB Keyboard",
  "description": "Standard keyboard",
  "price": 29.5,
  "stock": 10,
  "minStock": 3,
  "categoryId": "category_cuid"
}
```

Validation: SKU/name/category are required; price, stock, and minimum stock are non-negative; SKU is unique; category must exist. A successful create returns 201.

## Categories

| Method | Route | Behavior |
|---|---|---|
| GET | `/categories?page=1&pageSize=10&search=` | List and search categories. |
| POST | `/categories` | Create a category. |

Create body: `{ "name": "Electronics", "description": "Optional description" }`. Names are unique.

## Movements

| Method | Route | Behavior |
|---|---|---|
| GET | `/movements?page=1&pageSize=10&productId=&type=` | List movements with filters. |
| POST | `/movements` | Atomically update stock and write an audit movement. |

Create body:

```json
{
  "productId": "product_cuid",
  "type": "OUT",
  "quantity": 2,
  "reason": "Internal use"
}
```

Valid `type` values are `IN`, `OUT`, and `ADJUSTMENT`. `IN` and `OUT` use positive quantities; `ADJUSTMENT` uses a non-zero signed delta. The API derives `userId` from the session; clients must not send it. `OUT` cannot produce negative stock. The stock update and movement insert must share a Prisma transaction.

## AI assistant

`POST /ai-assistant` is a Member 3 extension point. It must not mutate inventory. Generated recommendations require an authorized human review, and no confidential or personal data may be sent to a third-party provider without approval.

## Supplier webhook

`POST /webhooks/supplier` accepts a JSON `supplier.restock` event and an `x-supplier-signature` header in `sha256=<hex>` format. The HMAC-SHA256 signature is calculated from the exact raw request body with `SUPPLIER_WEBHOOK_SECRET`. Invalid signatures return 401; malformed events return 400; valid events return 202.

## Status codes

200 successful read/update; 201 created; 202 accepted webhook; 204 deleted with no response body; 400 malformed input; 401 unauthenticated/invalid signature; 403 forbidden; 404 missing resource; 409 unique/stock conflict; 413 payload too large; 500 unexpected error; 501 unimplemented team-owned route; 503 service not configured/unavailable.
