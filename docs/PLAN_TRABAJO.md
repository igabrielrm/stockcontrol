# 36-Hour Team Delivery Plan

## Goal

Deliver a demonstrable inventory management system for the UCE Web Programming course using five parallel workstreams, with a working core before optional protocol demonstrations.

## Team ownership

| Member | Workstream |
|---|---|
| 1 — Ioshua Gabriel Rosero | Architecture, Supabase/Prisma, auth foundation, shared design system, repository coordination |
| 2 | UI/UX, dashboard modules, SSR/SSG/ISR/CSR/Jamstack, Formik/Chakra/MUI comparison |
| 3 | REST APIs, server-side Zod validation, stock transactions, AI-assisted interface |
| 4 | WebSocket, supplier webhook integration, GraphQL, gRPC, SOAP |
| 5 | OWASP controls, integration tests, evidence, deployment, final compliance documentation |

## 36-hour sequence

### Hours 0–4: Stabilize the baseline
- Agree on Prisma field names, movement semantics, REST response shape, and error format.
- Configure local environment variables and confirm Supabase access.
- Apply the additive initial migration and development seed.
- Create the team branches and import the Jira backlog if Jira is available.

**Exit criteria:** schema/client validate; migration and seed complete; no secrets tracked.

### Hours 4–12: Core vertical slice
- Member 3 implements authenticated product/category REST reads and writes.
- Member 2 connects dashboard and product forms to the stable API.
- Member 1 supports schema/integration conflicts and keeps the shared shell stable.
- Member 5 adds auth, role, input, and stock-integrity test cases.

**Exit criteria:** a signed-in user can inspect products and a permitted user can create a product.

### Hours 12–20: Inventory workflows and render strategies
- Implement IN/OUT/ADJUSTMENT transaction behavior and low-stock KPIs.
- Demonstrate SSR dashboard, ISR catalog, and CSR product interactions; document SSG/Jamstack boundaries.
- Add search, filtering, and pagination.

**Exit criteria:** stock and movement history remain consistent; stock cannot become negative.

### Hours 20–28: Course technology demonstrations
- Complete WebSocket low-stock event, signed supplier webhook, and GraphQL query/mutation.
- Implement minimal independent gRPC/Protocol Buffers and SOAP/WSDL demonstrations.
- Add the Formik/React Hook Form and UI-library comparison page.

**Exit criteria:** each demonstration has a reproducible command and a concise explanation.

### Hours 28–34: Quality and deployment
- Run lint, TypeScript, Prisma validation, production build, and API/security checks.
- Verify responsive layout, keyboard access, role restrictions, and secret hygiene.
- Deploy a demo only after secrets and external service access are reviewed.

### Hours 34–36: Evidence and presentation
- Capture test evidence, update the compliance matrix, record known limitations, and prepare the presentation.
- Freeze the release candidate on `develop`, review, then merge to `main`.

## API and data agreements

- IDs are CUID strings and timestamps are ISO 8601 UTC.
- Paginated lists use `{ "data": [], "meta": { "page": 1, "pageSize": 10, "total": 0, "totalPages": 0 } }`.
- Errors use `{ "error": { "code": "...", "message": "..." } }`.
- `IN` and `OUT` quantities are positive; `ADJUSTMENT.quantity` is a non-zero signed delta.
- Stock changes and movement inserts use one transaction.
- The server derives movement `userId` from the session.

## Definition of done

Every merged task has a named owner, reviewed PR, reproducible verification, controlled errors, and updated documentation. The build must pass before work is merged into `main`.
