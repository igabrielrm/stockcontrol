# StockControl — Technical Report

## 1. Problem Statement & Objectives

Small and mid-sized warehouses and academic labs frequently track stock using disconnected spreadsheets, leading to untracked stock deductions, negative inventory balances, delayed restock alerts, and lack of user-level auditability.

**StockControl** solves this by providing a role-protected, transactional web inventory system built with Next.js App Router, PostgreSQL (Supabase), and Prisma. Its primary objectives are:

1. Enforce relational data integrity and atomic stock ledger updates (`IN`, `OUT`, `ADJUSTMENT`) so product stock can never become negative.
2. Provide role-based access control (`ADMIN` and `OPERATOR`) backed by bcrypt password hashing and signed `httpOnly` session cookies.
3. Demonstrate multiple web rendering strategies (**SSR**, **SSG**, **ISR**, **CSR**, and **Jamstack**), form/UI library trade-offs (**React Hook Form + Zod** vs **Formik + Yup**, **Tailwind CSS** vs **Chakra UI v3** & **Material UI**), and communication protocols (**REST**, **GraphQL**, **WebSockets**, **Webhooks**, **gRPC**, **SOAP**).

## 2. Requirements Summary

### Functional Requirements
- **Authentication & RBAC:** Sign-in/sign-out (`POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`); `ADMIN` manages catalog configuration and users, while `OPERATOR` reviews stock and records movements.
- **Public Catalog (ISR + Jamstack):** Read-only public view (`/catalog`) exposing non-sensitive product/category metadata without authentication.
- **Inventory Dashboard & CRUD:** Live SSR KPIs (`/dashboard`), CSR product/category management (`/dashboard/products`), and CSR transactional stock movements with live projected stock preview (`/dashboard/movements`).
- **Communications & Protocol Demos:** Authenticated GraphQL endpoint (`/api/graphql`), HMAC-SHA256 supplier webhook (`/api/webhooks/supplier`), and standalone WebSocket, gRPC, and SOAP services (`services/`).
- **Technology Comparison Showcase:** Isolated side-by-side demos at `/demos` and `/demos/ssg`.

### Non-Functional Requirements
- **Security (SEG-01..SEG-08):** Password hashing with bcrypt, HMAC-SHA256 signed 8h `httpOnly` `SameSite=Lax` cookies, server-side role guards, Zod input validation, parameterized Prisma queries, origin checks, secret hygiene (`.env` excluded), and controlled error payloads.
- **Accessibility & Responsiveness:** Keyboard focus indicators, accessible `<dialog>` modals with focus trapping and `Escape` dismissal, `aria-live` status toasts, mobile drawer navigation, and persistent light/dark themes.

## 3. Architecture & Rendering Strategies

```text
Browser (React 19, TanStack Query, React Hook Form, Zustand)
   |
   +--> Middleware (HMAC Session + RBAC Guard for /dashboard & /api/categories writes)
   |
   +--> Next.js 15 App Router
   |      |-- /dashboard          (SSR: force-dynamic)
   |      |-- /catalog            (ISR: revalidate = 60 + Jamstack client filter)
   |      |-- /demos/ssg          (SSG: force-static)
   |      |-- /dashboard/products (CSR: TanStack Query + RHF + Zod)
   |      |-- /dashboard/movements(CSR: TanStack Query + RHF + Zod)
   |      |-- /demos              (Isolated Formik, Chakra UI v3, MUI showcases)
   |      +-- /api/*              (Auth, Health, GraphQL, Webhook, REST endpoints)
   |
   +--> Prisma ORM --> Supabase PostgreSQL (User, Category, Product, Movement)

Standalone Services (/services):
   |-- ws-server/   (Authenticated WebSocket low-stock broadcaster)
   |-- grpc-demo/   (Protocol Buffers + gRPC server/client)
   +-- soap-demo/   (WSDL + SOAP server/client)
```

## 4. Data Model & Integrity Rules

- **`User`**: `id` (CUID), `name`, `email` (unique), `passwordHash`, `role` (`ADMIN` | `OPERATOR`), `createdAt`.
- **`Category`**: `id` (CUID), `name` (unique), `description`, `createdAt`.
- **`Product`**: `id` (CUID), `sku` (unique), `name`, `description`, `price` (`DECIMAL(10,2)`), `stock`, `minStock`, `categoryId`, `createdAt`, `updatedAt`.
- **`Movement`**: `id` (CUID), `type` (`IN` | `OUT` | `ADJUSTMENT`), `quantity`, `reason`, `productId`, `userId`, `createdAt`.

Foreign keys use `onDelete: Restrict` so products or categories with historical audit movements cannot be silently erased. Stock updates and movement inserts execute within a single database transaction, and `userId` is always derived from the verified server session.

## 5. Key Technical Decisions

| Decision | Choice Made | Rationale & Trade-Off |
|---|---|---|
| Production Forms | **React Hook Form + Zod** over Formik + Yup | Uncontrolled DOM refs avoid full-form re-renders on keystrokes, offer native React 19 compatibility, and share Zod types directly (`z.infer`). Formik + Yup is retained in `/demos` for academic comparison. |
| Core Styling & Theme | **Tailwind CSS + CSS Variables + Zustand** | Lightweight design tokens with persistent `.dark` class switching (`stockcontrol-theme`). |
| Secondary UI Libraries | **Chakra UI v3 (`preflight: false`) & Material UI (`AppRouterCacheProvider`)** | Isolated strictly inside `/demos` so Chakra's CSS reset does not override global styles and MUI syncs cleanly with Zustand's dark/light mode. |
| Auth Session Mechanism | **HMAC-SHA256 signed `httpOnly` cookie** | Edge-compatible (`crypto.subtle` in Next.js middleware) with zero external auth vendor lock-in and built-in CSRF mitigation (`SameSite=Lax` + trusted origin validation). |
| Public Catalog Pattern | **ISR (`revalidate = 60`) + Jamstack client filtering** | Avoids exposing authenticated APIs or hardcoding persisted sample records while allowing instant browser search/filtering over the cached snapshot. |
| Protocol Isolation | **Standalone `/services/*` Node servers** | WebSockets, gRPC, and SOAP require persistent TCP/HTTP listeners incompatible with stateless serverless route handlers. |

## 6. Verification & Testing Summary

All automated checks run via Node's native test runner (`tsx --test`), TypeScript (`tsc --noEmit`), ESLint (`eslint .`), Prisma CLI (`prisma validate`), and Next.js production build (`next build`):
- **Security Controls (`tests/security.test.ts`):** 6/6 tests passing (`SEG-01` through `SEG-08`).
- **WebSocket Service (`tests/communications-ws.test.ts`):** 2/2 tests passing (401 rejection, authenticated broadcast, exponential backoff reconnection, graceful fallback).
- **GraphQL, gRPC & SOAP (`tests/communications-protocols.test.ts`):** 3/3 tests passing (role checks, low-stock notification trigger, gRPC & SOAP `GetStock` validation).
- **Build & Static Analysis:** `npm run typecheck`, `npm run lint`, and `npm run build` (22/22 routes) pass cleanly. Detailed test cases and resolved incidents are recorded in [`TEST_EVIDENCE.md`](./TEST_EVIDENCE.md).

## 7. Known Limitations & Conclusions

1. **Pending Member 3 REST/AI Merge:** At the time of this report on `develop`, PRs #4, #5, and #6 (`feature/member-3-rest-api`, `feature/member-3-stock-movements`, `feature/member-3-ai-assistant`) are open in GitHub awaiting merge into `develop`. Until merged, `/api/products`, `/api/categories`, `/api/movements`, and `/api/ai-assistant` on `develop` return `501 NOT_IMPLEMENTED`, and the CSR UI explicitly surfaces controlled error banners.
2. **AI Assistant Scope:** `/api/ai-assistant` has no external LLM provider key configured; recommendations are strictly advisory and never mutate stock autonomously.
3. **Standalone Protocols:** `services/ws-server`, `services/grpc-demo`, and `services/soap-demo` are designed for local Node.js execution (`npx tsx ...`) rather than serverless deployment on platforms like Vercel.

**Conclusion:** StockControl satisfies the architectural, security, rendering-strategy, and protocol-integration goals for the course, with clean separation between core inventory workflows and isolated comparative demonstrations.
