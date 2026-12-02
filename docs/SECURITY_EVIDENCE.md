# Security, Accessibility, and Delivery Evidence (Member 5)

## 1. OWASP Top 10 / SEG-01 to SEG-08 Mapping

| Control | Implementation | Test / Verification | Status |
|---|---|---|---|
| **SEG-01** Password storage & auth | `bcryptjs` hash comparison and generic `401` error in `src/app/api/auth/login/route.ts` | `tests/security.test.ts` (`SEG-01`) | Verified |
| **SEG-02** Session protection | HMAC-SHA256 signed `httpOnly`, `SameSite=Lax`, 8h TTL token in `src/lib/auth/session.ts` | `tests/security.test.ts` (`SEG-02`) | Verified |
| **SEG-03** Access control (RBAC) | `ADMIN` / `OPERATOR` checks in `middleware.ts` for `/dashboard/users`, `/dashboard/admin`, and `/api/categories` writes | `tests/security.test.ts` (`SEG-03`) | Verified |
| **SEG-04** Input validation | Strict Zod schemas on login (`loginSchema`) and supplier webhook (`supplierEventSchema`) | `tests/security.test.ts` (`SEG-04`) | Verified |
| **SEG-05** Injection prevention | Prisma ORM operations and parameterized `$queryRaw` in `src/app/api/health/route.ts` | Code review (`src/app/api/`) | Verified |
| **SEG-06** CSRF / origin protection | `SameSite=Lax` cookie + `hasTrustedOrigin` in `src/lib/auth/origin.ts` | `tests/security.test.ts` (`SEG-06`) | Verified |
| **SEG-07** Secrets & configuration | `.env` excluded in `.gitignore`; `.env.example` uses placeholders only | `tests/security.test.ts` (`SEG-07`) | Verified |
| **SEG-08** Logging & controlled errors | Sanitized error codes on auth failure; `timingSafeEqual` HMAC check on `src/app/api/webhooks/supplier/route.ts` | `tests/security.test.ts` (`SEG-08`) | Verified |

## 2. Accessibility & Responsive UI Audit

- **Keyboard & focus management:** `src/app/globals.css` defines `:focus-visible { outline: 3px solid var(--focus); }` and `outline-offset: 3px` across interactive controls.
- **Dialog semantics:** `src/components/ui/modal.tsx` uses `<dialog aria-modal="true" aria-labelledby="ui-modal-title">`, traps `Tab` / `Shift+Tab`, closes on `Escape`, and restores previous focus on close.
- **Mobile navigation:** `src/components/dashboard-shell.tsx` provides `.mobile-menu-toggle` with `aria-expanded`, `aria-controls="dashboard-navigation"`, and `aria-label`.
- **Contrast tokens:** `src/app/globals.css` defines paired light (`#f5f7fb` / `#172033`) and dark (`#101828` / `#f2f4f7`) surface and foreground tokens.

## 3. Deployment Handoff & Presentation Notes

- **Pre-merge checks:** `npx prisma validate`, `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`.
- **Deployment secret hygiene:** Configure `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `APP_URL`, and `SUPPLIER_WEBHOOK_SECRET` in hosting environment variables; never commit `.env`.
- **Known scope note:** REST CRUD endpoints (`/api/products`, `/api/categories`, `/api/movements`) and `/services/*` protocol demos remain owned by Members 3 and 4; re-run `npm test` after those modules merge into `develop`.
