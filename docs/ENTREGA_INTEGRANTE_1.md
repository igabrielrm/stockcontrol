# Member 1 Handoff

## Foundation delivered locally

- Next.js App Router, TypeScript, Tailwind CSS, and shared Query provider.
- Prisma/PostgreSQL data model for users, categories, products, and movements.
- Development seed with two roles, three categories, six products, and four initial movements.
- Bcrypt sign-in, HMAC-signed `httpOnly` session cookies, logout, and dashboard route guards.
- Shared accessible UI primitives, persistent dark mode, and responsive dashboard navigation.
- Dashboard KPI server page, ISR catalog shell, CSR product/movement shells, and member-owned API/demo skeletons.
- English setup, API contract, architecture, handoff, and team backlog documentation.

## Database status

The Supabase connection was previously verified with a parameterized Prisma `SELECT 1`; the public schema had no tables. The Windows Prisma schema engine crashed while attempting a migration, so no migration or seed was applied. Re-run `npx prisma validate`, `npx prisma generate`, `npx prisma migrate dev --name init`, and `npx prisma db seed` from a supported Node.js environment. The local `.env` is ignored and was not committed.

## Seed accounts

The seed creates `admin@uce.edu.ec` (`ADMIN`) and `operator@uce.edu.ec` (`OPERATOR`). Their passwords must be set locally using `SEED_ADMIN_PASSWORD` and `SEED_OPERATOR_PASSWORD`; the project does not ship default passwords.

## Ownership and integration

- Member 2 owns `src/app/(public)/catalog`, dashboard product/movement UI, and `src/app/demos`.
- Member 3 owns REST handlers for products/categories/movements and the AI assistant endpoint.
- Member 4 owns GraphQL, supplier event persistence, and the standalone WebSocket/gRPC/SOAP demos.
- Member 5 owns security verification, test evidence, deployment, and final compliance documentation.
- Coordinate shared edits to `prisma/schema.prisma`, `src/app/globals.css`, root providers, and API contracts before merging.

## GitHub and external tools

GitHub account `igabrielrm` is authenticated. Branch `main` contains the foundational root files and branch `develop` contains the full base architecture; both are pushed to https://github.com/igabrielrm/stockcontrol. Jira project StockControl (SC) is available at https://igabrielrm.atlassian.net/jira/software/projects/SC/boards/35 with tickets SC-1 through SC-13. The Confluence technical guide is published at https://igabrielrm.atlassian.net/wiki/spaces/DDS/pages/4325379.

## Handoff checklist

- [x] English documentation and environment template
- [x] `.env` excluded from Git
- [x] Relational schema and seed implementation
- [x] Auth/session and role guard foundation
- [x] Shared UI, theme, providers, and responsive navigation
- [x] Member-owned routes and demo skeletons
- [ ] Apply Prisma migration and seed against the intended database
- [x] Run lint, typecheck, and production build after dependencies are restored
- [x] Create/push GitHub commits and branches
- [x] Create Jira issues and Confluence page
