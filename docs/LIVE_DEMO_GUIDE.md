# StockControl — Live Group Demo & Defense Guide

## 1. Pre-Demo Checklist

1. Ensure `.env` is configured locally (never committed) and Supabase has the seeded accounts (`admin@uce.edu.ec` and `operator@uce.edu.ec`).
2. Start the Next.js server:
   ```powershell
   npm run dev
   ```
3. Verify health endpoint: `http://localhost:3000/api/health` returns `{"status":"ok","database":"connected"}`.
4. Run automated verification before presenting:
   ```powershell
   npm run typecheck
   npm run lint
   npm test
   ```

## 2. Live Demonstration Flow (No Slides Required)

1. **Public Static/ISR Layer (Member 2):**
   - Open `http://localhost:3000/` → click **Public catalog** (`/catalog`).
   - Show the `ISR · revalidate = 60s` badge, generation timestamp, and client-side Jamstack search/category filters (zero private data exposed).
   - Open `/demos/ssg` (`force-static`) to contrast build-time timestamp vs ISR and SSR.
2. **Authentication & RBAC (Members 1 & 5):**
   - Sign in at `/login` as `operator@uce.edu.ec`.
   - Show that `/dashboard/users` is hidden in navigation and direct URL access redirects to `/dashboard?unauthorized=1`.
   - Sign out and sign in as `admin@uce.edu.ec` to unlock `/dashboard/users` and catalog write controls.
3. **SSR Dashboard & CSR Inventory Modules (Members 2 & 3):**
   - On `/dashboard`, show the `SSR · force-dynamic` timestamp, KPI cards, low-stock table, category breakdown, and recent movements.
   - On `/dashboard/products`, demonstrate TanStack Query search, category filtering, pagination, React Hook Form + Zod validation, and Edit/Delete modals.
   - On `/dashboard/movements`, select a product and show the **live projected stock preview** blocking negative `OUT` quantities and highlighting low-stock thresholds.
4. **Technology Comparisons (`/demos`, Member 2):**
   - Submit equivalent validations in **Formik + Yup** vs **React Hook Form + Zod** and explain the comparison matrix.
   - Toggle Dark/Light mode in the sidebar to show **Material UI** (`AppRouterCacheProvider` + `ThemeProvider`) syncing with **Zustand**, while **Chakra UI v3** runs isolated with `preflight: false`.
5. **Communications & Standalone Services (Member 4):**
   - Show automated proof via `npm test` (11/11 passing) and optionally start standalone terminals for `services/ws-server`, `services/grpc-demo`, and `services/soap-demo`.

## 3. Individual Technical Defense Talking Points

- **Member 1 (Architecture, Auth, DB):** Prisma schema (`DECIMAL(10,2)`, `onDelete: Restrict`), bcrypt hashes, HMAC-SHA256 `httpOnly` cookie tokens verified in Edge `middleware.ts`.
- **Member 2 (Frontend, Rendering, Demos):** SSR vs ISR (60s) vs SSG vs CSR vs Jamstack; RHF uncontrolled refs vs Formik controlled state; Chakra `preflight: false` & MUI `AppRouterCacheProvider`; modal focus trapping & WCAG contrast tokens.
- **Member 3 (REST API, Transactions, AI):** Server-side Zod validation, standard `{ data, meta }` / `{ error }` shapes, atomic Prisma `$transaction` for `IN`/`OUT`/`ADJUSTMENT`, session-derived `userId`, and AI advisory guardrails.
- **Member 4 (GraphQL, Webhook, WS, gRPC, SOAP):** HMAC raw-body webhook validation (`timingSafeEqual`), post-commit WebSocket low-stock alerts with exponential backoff, GraphQL role checks, `.proto` and `.wsdl` standalone servers.
- **Member 5 (Security, QA, Delivery):** `SEG-01..08` mapping in `docs/SECURITY_EVIDENCE.md`, CSRF/origin guard, incident resolution in `docs/TEST_EVIDENCE.md`, and deployment readiness.
