# StockControl System Architecture

## Overview

StockControl is an inventory management application for the UCE Web Programming course. Next.js App Router serves the interface and Route Handlers. PostgreSQL hosted by Supabase stores users, categories, products, and stock movements through Prisma.

## Application structure

- `src/app`: routes, layouts, and Route Handlers.
- `src/components`: shared interface and provider components.
- `src/lib/auth`: signed session helpers and origin validation.
- `src/lib/prisma.ts`: hot-reload-safe Prisma singleton.
- `src/store`: persisted client preferences with Zustand.
- `prisma/schema.prisma`: relational data model.
- `services`: independent communication demonstrations.

## Data integrity

Categories own products; products own movements; users record movements. Foreign keys use restrictive deletion where history must remain auditable. Product stock and minimum stock must not be negative. A stock change and its movement record must be committed in one database transaction. `OUT` cannot exceed available stock. `ADJUSTMENT.quantity` is a signed delta and must have a non-zero value.

## Security boundaries

Passwords are stored as bcrypt hashes. Sessions are HMAC-signed, time-limited, and stored in `httpOnly` cookies. Role checks belong on the server. Browser-submitted movement data must never supply the actor's `userId`; derive it from the authenticated session. Webhook requests use HMAC signatures over the exact raw body.

## Rendering and state

- `/catalog`: static-first public page with a 60-second ISR interval.
- `/dashboard`: request-time server rendering and live database metrics.
- `/dashboard/products` and `/dashboard/movements`: client-side module shells using TanStack Query and React Hook Form.
- Zustand persists the light/dark theme preference.

## External integrations

REST is the primary application API. GraphQL, WebSocket, gRPC, and SOAP are isolated course demonstrations. No AI provider is configured; AI assistance must remain opt-in, advisory, and disclose limitations.
