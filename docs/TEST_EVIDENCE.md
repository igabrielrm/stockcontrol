# Test Evidence, Incidents, and Corrective Measures

## 1. Automated Verification Summary

| Suite / Command | Scope | Result | Notes |
|---|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | All TypeScript & TSX source files | Passed (0 errors) | Strict mode enabled (`tsconfig.json`) |
| `npm run lint` (`eslint .`) | Next.js Core Web Vitals & TypeScript ESLint rules | Passed (0 warnings/errors) | Verified across all routes and demos |
| `npm test` (`tsx --test tests/*.test.ts`) | Security (`SEG-01..08`), WebSocket, GraphQL, gRPC, SOAP | **11 / 11 Passed** | Duration: ~1.43s |
| `npm run build` (`prisma generate && next build`) | Production bundle, route validation & ISR/SSG generation | **22 / 22 Routes Passed** | Verified both with and without `.env` |
| `npx prisma validate` & `prisma migrate status` | Schema syntax & Supabase PostgreSQL sync | Passed | 1 migration applied; database schema up to date |
| Supabase Seed Verification | Row counts in shared PostgreSQL instance | Verified | 2 users, 3 categories, 6 products, 4 movements |

## 2. Automated Test Cases Breakdown (`npm test`)

| ID | Test File | Case Verified | Result |
|---|---|---|---|
| `TC-SEC-01` | `tests/security.test.ts` | `SEG-01`: bcrypt password hashing & wrong-password rejection | Pass |
| `TC-SEC-02` | `tests/security.test.ts` | `SEG-02`: HMAC session creation, tamper rejection, expiry & secret length check | Pass |
| `TC-SEC-03` | `tests/security.test.ts` | `SEG-03`: Middleware redirects unauthenticated users, blocks `OPERATOR` on `/dashboard/users` and `/api/categories` writes, allows `ADMIN` | Pass |
| `TC-SEC-04` | `tests/security.test.ts` | `SEG-04 & SEG-06`: Untrusted `Origin` returns `403`; invalid login payload returns `400` | Pass |
| `TC-SEC-05` | `tests/security.test.ts` | `SEG-04 & SEG-08`: Webhook rejects invalid HMAC (`401`), rejects negative quantity (`400`), accepts valid event (`202`) | Pass |
| `TC-SEC-06` | `tests/security.test.ts` | `SEG-07`: `.gitignore` excludes `.env` and `.env.example` contains placeholders only | Pass |
| `TC-WS-01` | `tests/communications-ws.test.ts` | WebSocket server rejects unauthenticated upgrades, rejects unauthorized `/publish` (`401`), broadcasts minimal `inventory.low_stock` payload | Pass |
| `TC-WS-02` | `tests/communications-ws.test.ts` | WebSocket client reconnects with exponential backoff and `publishLowStockAlert` handles unreachable server without throwing | Pass |
| `TC-GQL-01` | `tests/communications-protocols.test.ts` | GraphQL route rejects unauthenticated requests (`401`), blocks `OPERATOR` `ADJUSTMENT`, permits `OUT` and triggers low-stock alert | Pass |
| `TC-GRPC-01` | `tests/communications-protocols.test.ts` | Standalone gRPC server/client returns `GetStock` and rejects empty/unknown SKUs (`INVALID_ARGUMENT` / `NOT_FOUND`) | Pass |
| `TC-SOAP-01` | `tests/communications-protocols.test.ts` | Standalone SOAP server/client serves WSDL, resolves `GetStock`, and throws SOAP Fault for unknown SKUs | Pass |

## 3. Incidents Found & Corrective Measures Applied

| Incident | Impact | Root Cause | Corrective Measure |
|---|---|---|---|
| `next build` failed on `/api/webhooks/supplier/route.ts` | Production build aborted with `Type error: Property 'persistSupplierRestock' is incompatible with index signature` | Next.js 15 Route Handlers disallow exporting non-HTTP-method functions from `route.ts` | Removed the unused `export` keyword from `persistSupplierRestock` in `src/app/api/webhooks/supplier/route.ts` (commit `3d8e4c2`). |
| `SEG-04 & SEG-08` webhook test failed (`404 !== 202`) when `.env` was present locally | `npm test` failed on machines with Supabase `.env` configured | `PrismaClient` loaded `DATABASE_URL` from `.env`, causing `persistSupplierRestock` to query Supabase for `"SKU-100"` (non-existent in seeded data) | Isolated the unit test in `tests/security.test.ts` by temporarily clearing `process.env.DATABASE_URL` inside `try/finally` so it never hits or mutates the shared database. |
| `npm test` only executed `tests/security.test.ts` | Member 4 communication tests (`ws`, `graphql`, `grpc`, `soap`) were skipped by default `npm test` | `package.json` `test` script listed only one file | Updated `package.json` `"test"` script to execute all three test suites (`security`, `communications-ws`, `communications-protocols`). |
| Chakra UI v3 CSS reset & MUI v9 prop compatibility in `/demos` | Risk of Chakra global CSS reset breaking Tailwind utilities; MUI v9 `Box`/`Typography` TypeScript errors | Chakra v3 defaults to `preflight: true`; MUI v9 requires `sx` for `display`/`fontWeight` | Configured `createSystem(defaultConfig, { preflight: false })` in `chakra-demo.tsx` and moved layout/font props to `sx` inside `AppRouterCacheProvider` in `mui-demo.tsx`. |
| `formik` peer dependency conflict under React 19 | Standard `npm install formik` warned about React 18 peer range | Formik v2 `peerDependencies` still declare React `<=18` | Installed with `--legacy-peer-deps` and isolated Formik inside `"use client"` demo components; selected React Hook Form for production routes. |
| `/catalog` build failure when `DATABASE_URL` is absent in CI | `next build` logged Prisma connection errors during static page generation | ISR page queried Prisma unconditionally during build | Added `process.env.DATABASE_URL` guard + `try/catch` fallback in `src/app/(public)/catalog/page.tsx` without fabricating persisted sample data. |
