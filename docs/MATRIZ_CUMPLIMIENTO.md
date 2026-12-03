# Technical Compliance Matrix

| Requirement | Implementation Summary | Evidence Location | Status | Verifiable Evidence |
|---|---|---|---|---|
| Next.js App Router, React, TypeScript | App Router pages, layouts, and strict TS configuration | `src/app/`, `tsconfig.json` | Implemented | `npm run typecheck` & `npm run build` (22/22 routes) |
| Tailwind CSS with class-based dark mode | Tailwind v4 `@custom-variant dark` and CSS tokens | `src/app/globals.css` | Implemented | Light/dark token variables + `.dark` class |
| Zustand persistent theme | Persistent theme store with hydration safety | `src/store/theme-store.ts`, `src/components/theme-toggle.tsx` | Implemented | LocalStorage key `stockcontrol-theme` |
| TanStack Query provider | Client `QueryClientProvider` configured at root | `src/components/providers.tsx` | Implemented | `npm run build` + `/dashboard/products` & `/movements` |
| React Hook Form & Zod | Client forms with `zodResolver` validation | `src/app/login/page.tsx`, `src/app/dashboard/{products,movements}/page.tsx` | Implemented | Form validation & `npm run typecheck` |
| Supabase PostgreSQL & Prisma models | Relational schema (`User`, `Category`, `Product`, `Movement`) | `prisma/schema.prisma`, `prisma/migrations/` | Implemented & Migrated | `npx prisma validate` & `npx prisma migrate status` (up to date) |
| Development seed data | Idempotent seed for 2 roles, 3 categories, 6 products, 4 movements | `prisma/seed.ts` | Seeded in Supabase | Verified row counts: 2 users, 3 categories, 6 products, 4 movements |
| Bcrypt login & signed `httpOnly` sessions | `bcryptjs` verification + HMAC-SHA256 8h cookie | `src/app/api/auth/`, `src/lib/auth/session.ts` | Implemented | `tests/security.test.ts` (`SEG-01`, `SEG-02`) |
| Role-based access control | Middleware & server session guards (`ADMIN` / `OPERATOR`) | `middleware.ts`, `src/lib/auth/request-session.ts` | Implemented | `tests/security.test.ts` (`SEG-03`) |
| Products/categories/movements REST | Authenticated REST handlers with Zod & transactions | `src/app/api/{products,categories,movements}/` | Open in PRs #4–#5 | Pending merge of `feature/member-3-rest-api` & `stock-movements` into `develop` |
| AI-assisted recommendations | Advisory endpoint with disclosed limitations | `src/app/api/ai-assistant/route.ts` | Open in PR #6 | Pending merge of `feature/member-3-ai-assistant` into `develop` |
| SSR dashboard and live KPIs | Request-time `force-dynamic` KPIs, category summary & fallback | `src/app/dashboard/page.tsx` | Implemented | `npm run build` (`ƒ /dashboard`) |
| ISR public catalog & Jamstack | `revalidate = 60` read-only Prisma catalog + client filtering | `src/app/(public)/catalog/page.tsx`, `catalog-explorer.tsx` | Implemented | `npm run build` (`○ /catalog`, `Revalidate: 1m`) |
| SSG static reference | Build-time `force-static` rendering strategy map | `src/app/demos/ssg/page.tsx` | Implemented | `npm run build` (`○ /demos/ssg`) |
| CSR product and movement modules | TanStack Query CRUD, modals, filters, pagination & live stock preview | `src/app/dashboard/{products,movements}/page.tsx` | Implemented | `npm run typecheck`, `npm run lint`, `npm run build` |
| Formik, Chakra UI, Material UI showcase | Side-by-side Formik vs RHF + isolated Chakra v3 & MUI demos | `src/app/demos/page.tsx`, `src/app/demos/_components/` | Implemented | `npm run build` (`○ /demos`) |
| GraphQL query & movement mutation | Role-guarded GraphQL endpoint + schema | `src/app/api/graphql/route.ts`, `src/lib/graphql/inventory.ts` | Implemented | `tests/communications-protocols.test.ts` (Test 1) |
| Signed supplier webhook | HMAC-SHA256 verification, Zod validation, transactional restock | `src/app/api/webhooks/supplier/route.ts` | Implemented | `tests/security.test.ts` (`SEG-04 & SEG-08`) |
| WebSocket low-stock alerts | Authenticated WS server, reconnect backoff client & post-commit publisher | `services/ws-server/`, `src/lib/events/low-stock.ts` | Implemented | `tests/communications-ws.test.ts` (Tests 1–2) |
| gRPC and Protocol Buffers | Standalone gRPC server/client & `.proto` contract | `services/grpc-demo/` | Implemented | `tests/communications-protocols.test.ts` (Test 2) |
| SOAP and WSDL | Standalone SOAP server/client & `.wsdl` contract | `services/soap-demo/` | Implemented | `tests/communications-protocols.test.ts` (Test 3) |
| OWASP security evidence | SEG-01..SEG-08 mapping & automated verification | `docs/SECURITY_EVIDENCE.md`, `tests/security.test.ts` | Implemented | `npm test` (6/6 security checks passing) |
| Responsive UI & accessibility | Focus rings, `<dialog>` focus trap, `aria-live`, mobile menu | `src/components/ui/`, `src/components/dashboard-shell.tsx` | Implemented | `docs/SECURITY_EVIDENCE.md` Section 2 & `eslint .` |
| Technical report & test evidence | Consolidated technical report, test log, and live demo guide | `docs/TECHNICAL_REPORT.md`, `docs/TEST_EVIDENCE.md`, `docs/LIVE_DEMO_GUIDE.md` | Implemented | Committed in `docs/` |
