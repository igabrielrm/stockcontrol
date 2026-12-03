# REST API Contracts

Base URL: `http://localhost:3000/api`

## Conventions

- JSON request and response bodies use UTF-8.
- Timestamps are ISO 8601 UTC strings; IDs are CUID strings.
- Errors use `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [...] } }` (`details` is included on Zod validation errors).
- List queries use `page` (1-based, default `1`) and `pageSize` (default `10`, maximum `100`).
- Paginated responses use `{ "data": [], "meta": { "page": 1, "pageSize": 10, "total": 0, "totalPages": 0 } }`.
- Every protected route validates the signed `httpOnly` session cookie (`getRequestSession`) and required role on the server.
- Protected mutations (`POST`, `PATCH`, `DELETE`) also validate the request `Origin` against `APP_URL`.

## Role Access Matrix

| Resource | `GET` (list / detail) | `POST` / `PATCH` / `DELETE` |
|---|---|---|
| `/categories`, `/categories/:id` | `ADMIN`, `OPERATOR` | `ADMIN` only |
| `/products`, `/products/:id` | `ADMIN`, `OPERATOR` | `ADMIN` only |
| `/movements` (GET) | `ADMIN`, `OPERATOR` | `SC-8` (upcoming) |

## Authentication

| Method | Route | Behavior |
|---|---|---|
| POST | `/auth/login` | Accept `{ "email": "...", "password": "..." }`; sets the signed `httpOnly` session cookie. |
| POST | `/auth/logout` | Clears the session cookie. |
| GET | `/auth/me` | Returns the authenticated user profile or `401`. |

Responses: `200` on success, `400` on invalid JSON/input, `401` on invalid credentials, `403` on a disallowed origin, `503` when auth or its database dependency is unavailable.

## Categories

| Method | Route | Behavior |
|---|---|---|
| GET | `/categories?page=1&pageSize=10&search=` | Search (`name`, `description`) and paginate categories with `_count.products`. |
| POST | `/categories` | Create a category (`ADMIN` only). Returns `201`. |
| GET | `/categories/:id` | Fetch a single category by CUID (`404` if missing). |
| PATCH | `/categories/:id` | Update `name` and/or `description` (`ADMIN` only). |
| DELETE | `/categories/:id` | Delete a category (`ADMIN` only). Returns `204` or `409` if products reference it. |

Create body (`POST /categories`):

```json
{
  "name": "Electronics",
  "description": "Optional description"
}
```

Validation: `name` 2..80 chars (unique, returns `409` on duplicate); `description` optional/nullable up to 500 chars.

## Products

| Method | Route | Behavior |
|---|---|---|
| GET | `/products?page=1&pageSize=10&search=&categoryId=` | Search (`sku`, `name`), filter by `categoryId`, and paginate. |
| POST | `/products` | Create a product (`ADMIN` only). Returns `201`. |
| GET | `/products/:id` | Fetch a single product with its `category` (`404` if missing). |
| PATCH | `/products/:id` | Update product fields (`ADMIN` only). `stock` cannot be edited here (use `/movements`). |
| DELETE | `/products/:id` | Delete a product (`ADMIN` only). Returns `204` or `409` if movements reference it. |

Create body (`POST /products`):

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

Validation:
- `sku`: 2..64 chars (unique, returns `409` on duplicate).
- `name`: 2..120 chars.
- `description`: optional/nullable up to 1000 chars.
- `price`: finite number `>= 0` (serialized as `number` in JSON responses).
- `stock` and `minStock`: integers `>= 0` (default `0`).
- `categoryId`: must exist (`404 CATEGORY_NOT_FOUND` if missing).

## Movements

| Method | Route | Behavior |
|---|---|---|
| GET | `/movements?page=1&pageSize=10&productId=&type=` | List movements with optional `productId` and `type` (`IN`, `OUT`, `ADJUSTMENT`) filters. |
| POST | `/movements` | `501` in `SC-7`; atomic stock update + audit movement will be implemented in `SC-8`. |

## Frontend Usage Examples

### Fetch paginated products (Client / TanStack Query)

```ts
const params = new URLSearchParams({
  page: "1",
  pageSize: "10",
  search: "keyboard",
  categoryId: ""
});

const response = await fetch(`/api/products?${params.toString()}`, {
  credentials: "include"
});

if (!response.ok) {
  const { error } = await response.json();
  throw new Error(error.message);
}

const { data, meta } = await response.json();
```

### Create a product (`ADMIN` session)

```ts
const response = await fetch("/api/products", {
  method: "POST",
  credentials: "include",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    sku: "ELEC-001",
    name: "USB Keyboard",
    description: "Standard keyboard",
    price: 29.5,
    stock: 10,
    minStock: 3,
    categoryId: "category_cuid"
  })
});
```

### Quick PowerShell smoke test

```powershell
# 1. Sign in and store cookie in $session
Invoke-RestMethod -Uri "http://localhost:3000/api/auth/login" `
  -Method Post -ContentType "application/json" -SessionVariable session `
  -Body '{"email":"admin@uce.edu.ec","password":"YOUR_ADMIN_PASSWORD"}'

# 2. List categories and products
Invoke-RestMethod -Uri "http://localhost:3000/api/categories?page=1&pageSize=10" -WebSession $session
Invoke-RestMethod -Uri "http://localhost:3000/api/products?page=1&pageSize=10&search=usb" -WebSession $session
```

## AI assistant

`POST /ai-assistant` is a Member 3 extension point (`SC-9`). It must not mutate inventory. Generated recommendations require an authorized human review, and no confidential or personal data may be sent to a third-party provider without approval.

## Supplier webhook

`POST /webhooks/supplier` accepts a JSON `supplier.restock` event and an `x-supplier-signature` header in `sha256=<hex>` format. The HMAC-SHA256 signature is calculated from the exact raw request body with `SUPPLIER_WEBHOOK_SECRET`. Invalid signatures return `401`; malformed events return `400`; valid events return `202`.

## Status codes

`200` successful read/update; `201` created; `202` accepted webhook; `204` deleted with no response body; `400` malformed input; `401` unauthenticated/invalid signature; `403` forbidden/disallowed origin; `404` missing resource; `409` unique/stock/dependency conflict; `413` payload too large; `500` unexpected error; `501` unimplemented team-owned route; `503` service not configured/unavailable.
