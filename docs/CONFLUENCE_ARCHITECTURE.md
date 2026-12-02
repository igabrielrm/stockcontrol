# StockControl — System Architecture & Technical Guide (Web Programming)

> Published in Confluence: [StockControl — System Architecture & Technical Guide (Web Programming)](https://igabrielrm.atlassian.net/wiki/spaces/DDS/pages/4325379/StockControl+System+Architecture+Technical+Guide+Web+Programming). This Markdown file is the canonical local copy.

## 1. System Overview & Scope

StockControl is an inventory management system for the UCE Web Programming course (7th semester). It provides a shared interface to organize product categories, review current quantities, record stock changes, and identify items that need replenishment.

### Roles

- **ADMIN:** manages application configuration and privileged operations.
- **OPERATOR:** reviews inventory and records routine stock movements.

Server-side authorization is required for every protected page and API mutation. Hiding a control in the browser is not authorization.

### Inventory workflow

1. An administrator creates categories and products.
2. An authorized user signs in and receives a signed session cookie.
3. A user records an `IN`, `OUT`, or signed `ADJUSTMENT` movement.
4. The backend validates the request and derives `userId` from the session.
5. A Prisma transaction updates product stock and writes the movement record together.
6. Low-stock views and events identify products at or below `minStock`.

The database invariant is that product stock never becomes negative. An `OUT` larger than current stock is rejected. `ADJUSTMENT.quantity` is a non-zero signed delta.

## 2. Architecture & Tech Stack

```text
+-------------------+        +----------------------------------+
| Browser           |------->| Next.js App Router               |
| React UI          |        | Middleware: session + role guard  |
| TanStack Query    |        | Server pages + Route Handlers     |
| Zustand theme     |        +----------------+-----------------+
+-------------------+                         |
                                               | Prisma ORM
                  +----------------------------v-------------------+
                  | Supabase PostgreSQL                            |
                  | User | Category | Product | Movement           |
                  +------------------------------------------------+

 Standalone course demonstrations:
 REST (core) | WebSocket | Supplier Webhook | GraphQL | gRPC | SOAP
```

### Stack

- Next.js App Router, React, and TypeScript.
- Tailwind CSS v4 with a `.dark` class-based variant.
- Zustand with local storage persistence for UI theme preference.
- TanStack Query for client-side server state and mutation invalidation.
- React Hook Form and Zod for forms and validation.
- PostgreSQL on Supabase, Prisma ORM, and parameterized query operations.
- bcryptjs password hashes and HMAC-signed `httpOnly` session cookies.

### Rendering plan

- `/dashboard`: request-time server rendering and live database KPIs.
- `/catalog`: public static-first page with `revalidate = 60` for ISR.
- `/dashboard/products` and `/dashboard/movements`: client interaction shells.
- The public catalog is decoupled from authenticated dashboard data; no persisted inventory is hard-coded into the public shell.

## 3. Data Model

| Model | Fields | Relationships and constraints |
|---|---|---|
| `User` | `id`, `name`, `email`, `passwordHash`, `role`, `createdAt` | Unique email; role is `ADMIN` or `OPERATOR`; one user records many movements. |
| `Category` | `id`, `name`, `description`, `createdAt` | Unique name; one category contains many products. |
| `Product` | `id`, `sku`, `name`, `description`, `price`, `stock`, `minStock`, `categoryId`, `createdAt`, `updatedAt` | Unique SKU; belongs to one category; has many movements; stock and minimum are non-negative. |
| `Movement` | `id`, `type`, `quantity`, `reason`, `productId`, `userId`, `createdAt` | Type is `IN`, `OUT`, or `ADJUSTMENT`; belongs to one product and one user. |

Foreign keys restrict deletion of categories/products/users with dependent data so audit history remains valid. Monetary values use PostgreSQL `DECIMAL(10,2)`. IDs are CUID strings created by Prisma. API timestamps use ISO 8601 UTC.

```text
Category 1 -------- * Product 1 -------- * Movement * -------- 1 User
```

The development seed creates two users, three categories, six products (including low-stock products), and four initial movements. Seed passwords are supplied locally through `SEED_ADMIN_PASSWORD` and `SEED_OPERATOR_PASSWORD`; the repository contains no default passwords.

## 4. Technical Compliance Strategy (Units 1 to 5)

| Unit / requirement | Planned or current implementation | Status |
|---|---|---|
| Unit 1 — React ecosystem | React components, App Router, TypeScript, Tailwind, Zustand, TanStack Query, React Hook Form, and Zod | Foundation present; module tasks remain |
| Unit 2 — SSR | Live KPI dashboard in `src/app/dashboard/page.tsx` | Implemented; requires migrated database |
| Unit 2 — SSG / Jamstack | Public catalog shell at `src/app/(public)/catalog/page.tsx` | Static shell; catalog data integration pending |
| Unit 2 — ISR | Catalog exports `revalidate = 60` | Configured; verify revalidation with real catalog data |
| Unit 2 — CSR | Product and movement client modules | UI shells; REST integration pending |
| Unit 3 — REST | `/api/products`, `/api/categories`, `/api/movements` | Member 3 TODO |
| Unit 3 — WebSocket | Standalone low-stock alert service | Member 4 TODO |
| Unit 3 — Webhook | `/api/webhooks/supplier`, HMAC-SHA256 validation | Signature validation implemented; persistence/inventory integration pending |
| Unit 3 — GraphQL | Products/stock query and movement mutation | Member 4 TODO |
| Unit 3 — gRPC / Protocol Buffers | `services/grpc-demo/inventory.proto` | Contract scaffolded; executable demo pending |
| Unit 3 — SOAP / WSDL | `services/soap-demo/inventory.wsdl` | Contract scaffolded; executable demo pending |
| Unit 4 — SEG-01: password storage and authentication | bcryptjs hash verification; generic invalid-credential response | Foundation implemented; test evidence pending |
| Unit 4 — SEG-02: session protection | Signed, 8-hour `httpOnly`, `SameSite=Lax`; `Secure` in production | Foundation implemented; expiry/forgery tests pending |
| Unit 4 — SEG-03: access control | `ADMIN` / `OPERATOR` roles; dashboard middleware guard | Foundation implemented; endpoint checks must be added by API owner |
| Unit 4 — SEG-04: input validation | Zod login and webhook validation; Zod API validation required | Partial |
| Unit 4 — SEG-05: injection prevention | Prisma operations and parameterized raw health query; no dynamic SQL | Foundation; review all new routes |
| Unit 4 — SEG-06: CSRF/origin protection | SameSite cookie and origin validation on login/logout | Foundation; review every mutation endpoint |
| Unit 4 — SEG-07: secrets/configuration | `.env` excluded; example contains placeholders only | Foundation; scan CI/deployment configuration |
| Unit 4 — SEG-08: logging/errors | Generic auth errors and sanitized webhook metadata | Partial; add structured audit tests |
| Unit 5 — responsive and accessible UI | Mobile navigation, keyboard focus rings, labels, dialog semantics, contrast tokens | Foundation implemented; manual accessibility audit pending |
| Unit 5 — comparative libraries | Formik, Chakra UI, and Material UI showcase | Member 2 TODO |
| Unit 5 — verification and deployment | Lint, typecheck, Prisma, build, evidence, deployment | Member 5 TODO |

The SEG labels above are project tracking identifiers, not a claim that the corresponding OWASP Top 10 verification has passed.

## 5. Git Workflow & Quickstart Guide

### Branches

- `main`: stable reviewed release.
- `develop`: integration branch.
- Feature branches: `feat/member-1-architecture`, `feat/member-2-frontend`, `feat/member-3-api`, `feat/member-4-communications`, and `feat/member-5-security`.

Open pull requests into `develop`, require review and CI, and merge tested releases into `main`. Keep schema, contracts, providers, and shared design tokens coordinated.

### Setup and run

```powershell
git clone https://github.com/igabrielrm/stockcontrol.git
cd stockcontrol
Copy-Item .env.example .env
npm install
```

Configure `.env` locally with `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET` (at least 32 unique characters), `APP_URL`, both seed passwords, and `SUPPLIER_WEBHOOK_SECRET`. Do not commit `.env`.

```powershell
npx prisma validate
npx prisma generate
npx prisma migrate dev --name init
npx prisma db seed
npm run dev
```

Open `http://localhost:3000`; health check: `http://localhost:3000/api/health`.

### Development seed accounts

- `admin@uce.edu.ec` — role `ADMIN`, password is the local `SEED_ADMIN_PASSWORD`.
- `operator@uce.edu.ec` — role `OPERATOR`, password is the local `SEED_OPERATOR_PASSWORD`.

Use only on a disposable development database. The seed fails when either password is unset.

### Repository and integration status

GitHub repository: https://github.com/igabrielrm/stockcontrol. `main` contains the foundational root files and `develop` contains the full base architecture and documentation. Jira project: StockControl (SC) at https://igabrielrm.atlassian.net/jira/software/projects/SC/boards/35 with tickets SC-1 through SC-13. Confluence: https://igabrielrm.atlassian.net/wiki/spaces/DDS/pages/4325379.
