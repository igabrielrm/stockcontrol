# StockControl Jira Backlog

Jira project: StockControl (SC) at https://igabrielrm.atlassian.net/jira/software/projects/SC/boards/35. Tickets SC-1 through SC-13 were created; Member 1 setup tickets SC-1, SC-2, and SC-3 are Done, and Member 2–5 tickets are To Do. This Markdown remains the detailed local backlog. The import-ready CSV is `JIRA_BACKLOG.csv`.

| Member | Jira keys |
|---|---|
| Member 1 — Ioshua Gabriel Rosero | SC-1, SC-2, SC-3 (Done) |
| Member 2 | SC-4, SC-5, SC-6 |
| Member 3 | SC-7, SC-8, SC-9 |
| Member 4 | SC-10, SC-11 |
| Member 5 | SC-12, SC-13 |

## Member 1 — Ioshua Gabriel Rosero

### Done locally: Establish architecture, Prisma schema, and team handoff
**Priority:** Highest  
**Status:** Done. Branch `develop` is pushed to GitHub; tickets SC-1, SC-2, and SC-3 are marked Done.

**Acceptance criteria**
- Next.js App Router, TypeScript, Tailwind, Prisma, Zustand, TanStack Query, React Hook Form, and Zod foundation is configured.
- The schema defines User, Category, Product, and Movement with referential integrity.
- Auth/session, role-guard, responsive navigation, shared UI, documentation, and member route skeletons exist.
- `.env` stays ignored and is not included in commits.
- Repository: https://github.com/igabrielrm/stockcontrol

## Member 2 — Frontend, rendering, and UI-library demos

### To Do: Complete responsive inventory UI and design system
**Priority:** High  
**Dependencies:** Member 1 architecture.

**Acceptance criteria**
- Dashboard, products, movement, and catalog pages are responsive and keyboard accessible.
- Search, category filtering, and pagination work against the approved API.
- Forms use React Hook Form and Zod and show pending, success, empty, and error states.
- Dark mode persists across reloads.

### To Do: Demonstrate rendering strategies and UI libraries
**Priority:** High  
**Dependencies:** UI foundation and stable API.

**Acceptance criteria**
- SSR, SSG, ISR, CSR, and Jamstack examples are labeled and reproducible.
- ISR revalidation is demonstrated at 60 seconds.
- The demos compare Formik and React Hook Form and include Chakra UI and Material UI examples.

## Member 3 — REST, validation, and AI-assisted interface

### To Do: Implement authenticated REST APIs
**Priority:** Highest  
**Dependencies:** Schema and auth foundation.

**Acceptance criteria**
- Product, category, and movement APIs validate all input with server-side Zod.
- Lists support search/filter/pagination and standard response/error shapes.
- Mutations enforce roles, return controlled status codes, and use Prisma safely.

### To Do: Implement atomic stock movement workflow
**Priority:** Highest  
**Dependencies:** Authenticated REST API.

**Acceptance criteria**
- `IN`, `OUT`, and signed `ADJUSTMENT` update stock and create history in one transaction.
- The actor is read from the verified session, never the request body.
- An insufficient-stock exit is rejected and stock cannot become negative.

### To Do: Add the optional AI assistant endpoint
**Priority:** Medium  
**Dependencies:** API validation and explicit provider approval.

**Acceptance criteria**
- Suggestions never mutate inventory automatically.
- Limitations and human review are explicit.
- Sensitive data and credentials are not forwarded without approval.

## Member 4 — Communications and protocol demonstrations

### To Do: Implement inventory events and supplier webhook
**Priority:** High  
**Dependencies:** Transactional movement service.

**Acceptance criteria**
- WebSocket low-stock events are sent after the stock transaction commits.
- Supplier webhooks validate HMAC over the raw body and reject invalid signatures.
- Logs include only validated event metadata.

### To Do: Implement GraphQL, gRPC, and SOAP demos
**Priority:** Medium  
**Dependencies:** Stable data contracts.

**Acceptance criteria**
- GraphQL provides a products/stock query and movement mutation with role checks.
- gRPC client/server use the committed Protocol Buffers contract.
- SOAP server/client use the WSDL contract and run independently of Next.js.

## Member 5 — Security, tests, and delivery

### To Do: Verify OWASP controls and accessibility
**Priority:** Highest  
**Dependencies:** Auth and API modules.

**Acceptance criteria**
- SEG-01..08 are mapped to implementation, tests, and evidence.
- Password, session, role, input-validation, webhook-signature, and stock-integrity cases are tested.
- Keyboard, focus, mobile navigation, and contrast checks are recorded.

### To Do: Run integration tests and deployment handoff
**Priority:** High  
**Dependencies:** Feature completion.

**Acceptance criteria**
- Lint, typecheck, Prisma validation, build, and end-to-end checks pass.
- Deployment configuration contains no committed secret.
- Final matrix, README, test evidence, and presentation notes are complete.
