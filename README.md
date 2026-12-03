# StockControl

StockControl is an academic inventory management system for the UCE Web Programming course. The five-person team is building it with Next.js App Router, React, TypeScript, Tailwind CSS, PostgreSQL on Supabase, and Prisma.

## Project links

- Repository: https://github.com/igabrielrm/stockcontrol
- Jira board: https://igabrielrm.atlassian.net/jira/software/projects/SC/boards/35
- Confluence guide: https://igabrielrm.atlassian.net/wiki/spaces/DDS/pages/4325379

## Team

- Sebastian Escuntar
- Fernando Lincango
- Jhostin Molina
- Ioshua Rosero
- Rodrigo Sango

## Requirements

- Node.js 20.9 or newer (Node.js 22 LTS is recommended).
- npm.
- A Supabase PostgreSQL project with a direct connection and an application connection URL.
- Git.

## Quick start

```powershell
git clone https://github.com/igabrielrm/stockcontrol.git
cd stockcontrol
Copy-Item .env.example .env
npm install
```

Edit `.env` locally. Never commit or share it. Set:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Application PostgreSQL URL; use the Supabase pooler where appropriate. |
| `DIRECT_URL` | Direct PostgreSQL URL used by Prisma migrations. |
| `AUTH_SECRET` | Unique random value with at least 32 characters. |
| `APP_URL` | Application origin, normally `http://localhost:3000`. |
| `SEED_ADMIN_PASSWORD` | Development seed password for `admin@uce.edu.ec`. |
| `SEED_OPERATOR_PASSWORD` | Development seed password for `operator@uce.edu.ec`. |
| `SUPPLIER_WEBHOOK_SECRET` | Unique shared secret for HMAC-signed supplier webhooks. |

Set unique seed passwords of at least 12 characters. Seed accounts are for local or disposable development databases only; do not use them in production.
Generate an authentication secret locally, for example:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

```powershell
npx prisma validate
npx prisma generate
npx prisma migrate dev --name init
npx prisma db seed
npm run dev
```

Open `http://localhost:3000`. The health endpoint is `http://localhost:3000/api/health`.

### Development seed accounts

The seed creates:

- `admin@uce.edu.ec` — `ADMIN`
- `operator@uce.edu.ec` — `OPERATOR`

Their passwords are exactly the local `SEED_ADMIN_PASSWORD` and `SEED_OPERATOR_PASSWORD` values. No default password is committed.

## Useful commands

```powershell
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
npm run db:generate
npm run db:migrate -- --name <migration-name>
npm run db:seed
npm run db:studio
```

## Standalone communication services

The WebSocket, gRPC, and SOAP assignments run as independent Node.js processes outside Next.js serverless routes:

```powershell
# WebSocket low-stock alert server & client
npx tsx services/ws-server/server.ts
WS_CLIENT_TOKEN="<session_token>" npx tsx services/ws-server/client.ts

# gRPC InventoryService server & client
npx tsx services/grpc-demo/server.ts
npx tsx services/grpc-demo/client.ts ELEC-001

# SOAP InventoryService server & client (WSDL at http://127.0.0.1:4002/soap/inventory?wsdl)
npx tsx services/soap-demo/server.ts
npx tsx services/soap-demo/client.ts ELEC-001
```

## Documentation index

- [Technical Report](docs/TECHNICAL_REPORT.md)
- [Compliance Matrix](docs/MATRIZ_CUMPLIMIENTO.md)
- [Test Evidence & Incidents](docs/TEST_EVIDENCE.md)
- [Security & Accessibility Evidence](docs/SECURITY_EVIDENCE.md)
- [Live Demo & Defense Guide](docs/LIVE_DEMO_GUIDE.md)
- [REST API Contracts](docs/CONTRATOS_API.md)

## Architecture

```text
src/
  app/                 Next.js pages, layouts, and Route Handlers
  components/ui/       Accessible shared UI components
  lib/auth/            Signed session and origin validation
  lib/prisma.ts        Prisma Client singleton
  store/               Zustand persistent preferences
prisma/
  schema.prisma        PostgreSQL models and relations
  seed.ts              Idempotent development data
services/
  ws-server/           Standalone WebSocket assignment
  grpc-demo/           Protocol Buffers and gRPC assignment
  soap-demo/           WSDL and SOAP assignment
docs/                  Architecture, contracts, backlog, and handoff
```

## Authentication and authorization

Sign-in compares bcrypt password hashes and issues an HMAC-signed, `httpOnly`, `SameSite=Lax` session cookie. The cookie is `Secure` in production and expires after eight hours. Dashboard routes require a valid session; `/dashboard/admin` is restricted to `ADMIN`. `OPERATOR` access is intended for day-to-day inventory workflows.

The UI/API modules marked with TODO are not production-ready APIs. Every new mutation endpoint must verify the session and role on the server, validate input with Zod, use Prisma parameters, and return controlled errors.

## Team workflow

- `main`: stable, reviewed work.
- `develop`: shared integration branch.
- Use `feat/member-1-architecture`, `feat/member-2-frontend`, `feat/member-3-api`, `feat/member-4-communications`, and `feat/member-5-security` (or smaller task branches).
- Open pull requests into `develop`; merge a tested release from `develop` into `main`.
- Keep each change focused, document API or schema changes, and run lint, typecheck, Prisma validation, and build before review.
- Never commit `.env`, passwords, tokens, database exports, or real personal data.

## Implementation status

The repository now includes the complete StockControl application: authenticated REST APIs, transactional stock movements, the AI-assisted recommendations interface, communication-protocol demos, OWASP security evidence, and the final technical deliverables. See `docs/MATRIZ_CUMPLIMIENTO.md`, `docs/TECHNICAL_REPORT.md`, and `docs/CONFLUENCE_ARCHITECTURE.md`.
