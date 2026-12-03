# Technical Compliance Matrix

| Requirement | Evidence location | Status |
|---|---|---|
| Next.js App Router, React, TypeScript | `src/app/`, `tsconfig.json` | Foundation |
| Tailwind CSS with class-based dark mode | `src/app/globals.css` | Foundation |
| Zustand persistent theme | `src/store/theme-store.ts` | Implemented |
| TanStack Query provider | `src/components/providers.tsx` | Implemented |
| React Hook Form and Zod | Login and dashboard module shells | Implemented in foundation |
| Supabase PostgreSQL and Prisma models | `prisma/schema.prisma` | Schema defined; migration not yet applied |
| Development seed data | `prisma/seed.ts` | Implemented; requires configured seed passwords and migrated database |
| Bcrypt login and signed `httpOnly` sessions | `src/app/api/auth/`, `src/lib/auth/` | Foundation implemented |
| Role-based dashboard route protection | `middleware.ts` | Implemented for dashboard and admin-only route prefix |
| Products/categories/movements REST | `src/app/api/{products,categories,movements}/` | Member 3 TODO |
| ISR public catalog | `src/app/(public)/catalog/page.tsx`, `src/app/(public)/catalog/catalog-explorer.tsx` | Implemented (`revalidate = 60` + Jamstack client filtering) |
| SSR dashboard and live KPIs | `src/app/dashboard/page.tsx` | Implemented (`force-dynamic` + category summary); requires migrated database and seed |
| CSR product and movement modules | `src/app/dashboard/{products,movements}/page.tsx` | Implemented with TanStack Query, RHF, Zod, modals, and live stock preview |
| Formik, Chakra UI, Material UI comparison | `src/app/demos/page.tsx`, `src/app/demos/ssg/page.tsx` | Implemented (Formik vs RHF, Chakra UI v3, MUI, SSG/ISR/SSR/CSR/Jamstack) |
| AI-assisted recommendations | `src/app/api/ai-assistant/route.ts` | Member 3 TODO; no provider configured |
| GraphQL query and movement mutation | `src/app/api/graphql/route.ts` | Member 4 TODO |
| Signed supplier webhook | `src/app/api/webhooks/supplier/route.ts` | HMAC validation implemented; persistence pending |
| WebSocket low-stock alerts | `services/ws-server/` | Member 4 TODO |
| gRPC and Protocol Buffers | `services/grpc-demo/` | Contract scaffolded; executable demo pending |
| SOAP and WSDL | `services/soap-demo/` | WSDL scaffolded; executable demo pending |
| OWASP security evidence | `docs/SECURITY_EVIDENCE.md`, `tests/security.test.ts` | SEG-01..08 mapped and automated tests passing |
| Responsive UI and accessibility | `src/components/ui/`, `src/components/dashboard-shell.tsx`, `src/app/globals.css` | Verified in `docs/SECURITY_EVIDENCE.md` |
