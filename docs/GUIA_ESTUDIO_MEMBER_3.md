# StockControl — Guía Técnica y de Estudio (Member 3: Backend REST API, Movimientos de Stock e IA)

> **Propósito del documento:** Esta guía cumple una doble función:
> 1. **Documentación técnica oficial para Confluence** del **Member 3** en el proyecto **StockControl (SC)** (Programación Web, 7.º semestre — UCE).
> 2. **Material de estudio desde cero** para preparar la sustentación técnica ante el docente.

---

## 1. Resumen Ejecutivo (Member 3 — SC-7, SC-8, SC-9)

El **Member 3** es responsable de construir la capa de **API REST en el servidor**, la **integridad transaccional del inventario** y el **punto de extensión de asistencia por IA** dentro del repositorio `igabrielrm/stockcontrol`.

Todas las ramas de trabajo nacen desde `develop` (rama de integración del equipo) y se integran mediante Pull Requests hacia `develop` antes de pasar a `main`:

| Ticket Jira | Rama Git (desde `develop`) | Qué resuelve | Estado / Alcance |
|---|---|---|---|
| **SC-7** | `feature/member-3-rest-api` | **API REST CRUD de Categorías y Productos + Consulta de Movimientos.** Expone endpoints paginados, búsqueda, filtros, serialización segura de decimales, validación estricta con Zod en servidor y control de acceso por roles (`ADMIN` / `OPERATOR`). | Implementado sobre `src/app/api/categories/**`, `src/app/api/products/**` y `GET /api/movements`. |
| **SC-8** | `feature/member-3-stock-movements` | **Registro transaccional y atómico de Movimientos de Stock (`POST /api/movements`).** Permite registrar entradas (`IN`), salidas (`OUT`) y ajustes (`ADJUSTMENT`), derivando el `userId` desde la sesión verificada y garantizando que el stock nunca sea negativo ni sufra condiciones de carrera. | Reemplaza el stub `501` actual en `src/app/api/movements/route.ts`. |
| **SC-9** | `feature/member-3-ai-assistant` | **Asistente de IA opcional de solo lectura (`POST /api/ai-assistant`).** Genera sugerencias de reposición o borradores de descripción de productos bajo el patrón *Human-in-the-Loop* y *Graceful Degradation* (`503` si no hay proveedor configurado). | Evoluciona el endpoint en `src/app/api/ai-assistant/route.ts`. |

---

## 2. Explicación desde 0 de cada tecnología utilizada

### 2.1 Next.js App Router & Route Handlers (`route.ts`)

**¿Qué es?**  
Next.js (en su arquitectura moderna **App Router**) permite que un mismo proyecto contenga tanto la interfaz visual (páginas React en `src/app/**/page.tsx`) como el **backend HTTP** sin necesidad de levantar un servidor Express separado.

**¿Cómo funcionan los Route Handlers?**  
Cualquier archivo llamado `route.ts` dentro de `src/app/api/...` se convierte automáticamente en un endpoint REST. En lugar de configurar rutas manualmente, la estructura de carpetas define la URL:
- `src/app/api/products/route.ts` → `/api/products` (exporta funciones `GET` y `POST`).
- `src/app/api/products/[id]/route.ts` → `/api/products/:id` (exporta `GET`, `PATCH`, `DELETE`).
- `src/app/api/movements/route.ts` → `/api/movements` (`GET` y `POST`).
- `src/app/api/ai-assistant/route.ts` → `/api/ai-assistant` (`POST`).

Cada función recibe un objeto `NextRequest` (con headers, cookies, `nextUrl.searchParams`, y cuerpo JSON) y retorna un `NextResponse.json(...)` con el código de estado HTTP correspondiente.

---

### 2.2 TypeScript

**¿Qué es y por qué lo usamos en el backend?**  
TypeScript es JavaScript con **tipado estático en tiempo de compilación**. En una API REST evita errores silenciosos antes de ejecutar el código:
- **Uniones discriminadas (Discriminated Unions):** Por ejemplo, en `src/lib/api/auth-guard.ts`, `RequireApiSessionResult` devuelve `{ ok: true; session: SessionPayload } | { ok: false; response: NextResponse }`. Si `auth.ok` es `false`, TypeScript obliga a retornar `auth.response` antes de poder leer `auth.session`. Lo mismo ocurre con `parseJsonBody` en `src/lib/api/http.ts`.
- **Tipos generados desde la base de datos:** `@prisma/client` genera tipos exactos como `Prisma.ProductWhereInput` o `Prisma.MovementWhereInput`, asegurando que los filtros de consulta coincidan con las columnas reales de PostgreSQL.
- **Serialización explícita:** En PostgreSQL los precios son `DECIMAL(10,2)` (`Prisma.Decimal`). El helper `serializeProduct` en `src/lib/api/http.ts` convierte `price` a `number` de TypeScript/JSON de forma uniforme.

---

### 2.3 Zod — Validación en servidor (OWASP `SEG-04`)

**¿Qué es?**  
Zod es una librería de validación de esquemas para TypeScript. Aunque el frontend valide formularios (con React Hook Form + Zod), **la validación del navegador siempre puede saltarse** usando `curl`, Postman o PowerShell. Por eso `SEG-04` exige validar **siempre en el servidor**.

**¿Cómo se aplica en StockControl?**  
En `src/lib/validation/inventory.ts` definimos los contratos exactos de entrada:
- `paginationQuerySchema`: convierte (`z.coerce.number()`) `page` (entero `>= 1`, default `1`) y `pageSize` (entero `1..100`, default `10`).
- `createCategorySchema` / `updateCategorySchema`: `name` entre 2 y 80 caracteres; `description` opcional/nullable hasta 500.
- `createProductSchema` / `updateProductSchema`: `sku` (2..64), `name` (2..120), `price` (`finite().min(0).max(99999999.99)`), `stock` y `minStock` (enteros `>= 0`). Nótese que `updateProductSchema` usa `.omit({ stock: true })`: **el stock no se puede editar por `PATCH /api/products/:id`**, obligando a usar `/api/movements` para mantener auditoría.
- `movementListQuerySchema`: valida `productId` y `type` (`z.enum(["IN", "OUT", "ADJUSTMENT"])`).

Cuando `.safeParse(...)` falla, `formatZodIssues(error)` en `src/lib/api/http.ts` transforma los errores en un arreglo legible `[{ field, message }]` y responde `400 Bad Request` con código `"VALIDATION_ERROR"`.

---

### 2.4 Prisma ORM y consultas parametrizadas en PostgreSQL/Supabase (`SEG-05`)

**¿Qué es?**  
Prisma es un ORM (*Object-Relational Mapper*) que traduce operaciones TypeScript (`prisma.product.findMany`, `prisma.category.create`, etc.) a SQL seguro ejecutado sobre PostgreSQL alojado en Supabase.

**¿Por qué previene Inyección SQL (`SEG-05`)?**  
En lugar de concatenar strings SQL (`"SELECT * FROM Product WHERE name = '" + search + "'"`), Prisma envía **consultas parametrizadas** (*prepared statements*) al motor PostgreSQL. Cualquier texto enviado por el usuario en `search` se trata estrictamente como un valor literal, nunca como código SQL ejecutable.

**Manejo centralizado de errores de base de datos:**  
El helper `handlePrismaError` en `src/lib/api/http.ts` traduce códigos internos de Prisma a respuestas HTTP limpias sin filtrar detalles internos del servidor (`SEG-08`):
- `P2002` (violación de clave única, ej. SKU o nombre duplicado) → `409 CONFLICT`
- `P2003` (violación de clave foránea, ej. intentar borrar una categoría con productos) → `409 CONFLICT`
- `P2025` (registro no encontrado) → `404 NOT_FOUND`
- `PrismaClientInitializationError` (base de datos caída/inalcanzable) → `503 SERVICE_UNAVAILABLE`
- Cualquier otro error → `500 INTERNAL_ERROR` genérico (registrando solo el código en consola).

---

### 2.5 Transacciones atómicas (`prisma.$transaction`), control de concurrencia (`updateMany` con condición `stock >= absDelta`) y rollback

**El problema clásico de inventario (Race Condition):**  
Imagina que un producto tiene `stock = 5` y dos operadores envían al mismo milisegundo una salida (`OUT`) de `4` unidades cada uno:
- Si primero lees `stock` (ambos ven `5`), validas en JavaScript (`5 >= 4` → pasa para ambos) y luego haces `stock = stock - 4`, el segundo sobrescribe al primero o deja el stock en `-3`. Eso rompe la invariante del sistema: **el stock nunca puede ser negativo**.

**La solución en `SC-8` (`POST /api/movements`):**
1. **Atomicidad con `prisma.$transaction(async (tx) => { ... })`:**  
   La actualización del stock en `Product` y la creación del registro de auditoría en `Movement` ocurren dentro de una única transacción ACID. Si falla la inserción del movimiento o falla la validación del stock, PostgreSQL ejecuta un **rollback automático**: no se guarda nada a medias.
2. **Control de concurrencia optimista/condicional con `updateMany`:**  
   En lugar de hacer `findUnique` y confiar en ese valor, la resta de stock se ejecuta en una sola sentencia atómica en PostgreSQL:
   - Para `OUT` (o `ADJUSTMENT` negativo con valor absoluto `absDelta`):
     ```ts
     const updated = await tx.product.updateMany({
       where: { id: productId, stock: { gte: absDelta } },
       data: { stock: { decrement: absDelta } }
     });
     ```
   - PostgreSQL bloquea la fila durante el `UPDATE` y evalúa `stock >= absDelta` de forma atómica.
   - Si `updated.count === 0`, significa que el producto no existe o que **no había stock suficiente** en ese instante. Entonces lanzamos un error controlado dentro de la transacción para provocar el **rollback** y responder `409 CONFLICT` (o `404 NOT_FOUND` si el producto no existe).
   - Para `IN` (o `ADJUSTMENT` positivo), se incrementa atómicamente con `stock: { increment: delta }`.

---

### 2.6 Autenticación con cookies `httpOnly` firmadas con HMAC, RBAC y protección CSRF con `Origin` (`SEG-02`, `SEG-03`, `SEG-06`)

Toda la seguridad de las rutas API se centraliza en `requireApiSession(request, options)` dentro de `src/lib/api/auth-guard.ts`:

1. **Protección CSRF mediante validación de `Origin` (`SEG-06`):**  
   En mutaciones (`POST`, `PATCH`, `DELETE`), pasamos `{ checkOrigin: true }`. `hasTrustedOrigin(request)` (`src/lib/auth/origin.ts`) compara el header `Origin` de la petición contra `APP_URL` (o `request.url`). Si un sitio externo malicioso intenta forzar una petición desde el navegador de la víctima, el `Origin` no coincide y se responde `403 ORIGIN_NOT_ALLOWED`. Además, la cookie lleva `SameSite=Lax`.
2. **Cookies `httpOnly` firmadas con HMAC-SHA256 (`SEG-02`):**  
   En `src/lib/auth/session.ts`, el token de la cookie `stockcontrol_session` (TTL de 8 horas = `SESSION_TTL_SECONDS`) tiene el formato `payloadBase64Url.firmaBase64Url`.
   - El payload contiene `{ sub: userId, role: "ADMIN" | "OPERATOR", exp: timestamp }`.
   - Se firma con `crypto.subtle` usando **HMAC-SHA256** y `AUTH_SECRET` (mínimo 32 caracteres). Si falta o es inválido, `requireApiSession` responde `503 AUTH_NOT_CONFIGURED`.
   - Como la cookie es `httpOnly`, JavaScript del navegador (`document.cookie`) **no puede leerla**, protegiendo contra robo de sesión por XSS.
   - Si no hay cookie o la firma/expiración falla, responde `401 UNAUTHORIZED`.
   - **Regla de oro:** El `userId` para registrar movimientos (`SC-8`) **nunca viene del JSON del cliente**; se toma exclusivamente de `auth.session.sub`.
3. **RBAC — Control de Acceso Basado en Roles (`SEG-03`):**  
   Si la ruta requiere privilegios (ej. `{ roles: ["ADMIN"] }` en creación/edición/eliminación de categorías y productos), `requireApiSession` verifica `options.roles.includes(session.role)`. Si un `OPERATOR` intenta crear o borrar un producto, recibe `403 FORBIDDEN`.

---

### 2.7 Asistente de IA opcional con patrón *Human-in-the-Loop* y *Graceful Degradation* (`SC-9`)

**¿Qué significa *Human-in-the-Loop*?**  
La IA **nunca muta la base de datos ni ejecuta movimientos de stock por su cuenta**. El endpoint `POST /api/ai-assistant` es estrictamente de **solo lectura / recomendación**: genera sugerencias de reabastecimiento o borradores de descripción de productos, pero un usuario autenticado (`ADMIN` o `OPERATOR`) debe revisar, aprobar y ejecutar manualmente cualquier acción en el sistema.

**¿Qué significa *Graceful Degradation* (Degradación elegante)?**  
StockControl debe funcionar al 100% en entornos locales o académicos aunque el estudiante o docente no tenga una API key de proveedor de IA configurada:
- Si la variable de entorno del proveedor (ej. clave de API) no está configurada, el endpoint **no se cae con un `500`**.
- Responde de forma controlada con `503 SERVICE_UNAVAILABLE` (o un estado informativo documentado) indicando que el servicio de IA no está habilitado y recordando sus limitaciones, sin exponer datos confidenciales ni personales (PII) a terceros.

---

## 3. Diagramas Mermaid

### 3.1 Flujo de una petición REST autenticada (`POST /api/products`)

```mermaid
sequenceDiagram
    actor Admin as Cliente (ADMIN)
    participant Route as POST /api/products
    participant Guard as requireApiSession
    participant Zod as createProductSchema
    participant DB as Prisma / PostgreSQL

    Admin->>Route: POST /api/products (Cookie + Origin + JSON)
    Route->>Guard: requireApiSession(request, roles=["ADMIN"], checkOrigin=true)
    Guard->>Guard: hasTrustedOrigin(request)
    alt Origin no permitido
        Guard-->>Admin: 403 ORIGIN_NOT_ALLOWED
    end
    Guard->>Guard: getRequestSession() + verifySessionToken(HMAC)
    alt Sin sesion o firma invalida
        Guard-->>Admin: 401 UNAUTHORIZED
    else Rol != ADMIN
        Guard-->>Admin: 403 FORBIDDEN
    end
    Guard-->>Route: ok=true, session
    Route->>Route: parseJsonBody(request)
    alt JSON malformado
        Route-->>Admin: 400 INVALID_JSON
    end
    Route->>Zod: safeParse(body)
    alt Error de validacion
        Route-->>Admin: 400 VALIDATION_ERROR + details
    end
    Route->>DB: category.findUnique(categoryId)
    alt Categoria no existe
        Route-->>Admin: 404 CATEGORY_NOT_FOUND
    end
    Route->>DB: product.create(data)
    alt SKU duplicado (P2002)
        DB-->>Route: Prisma P2002
        Route-->>Admin: 409 CONFLICT
    end
    DB-->>Route: Producto creado
    Route-->>Admin: 201 Created + serializeProduct(created)
```

### 3.2 Flujo atómico y control de concurrencia en `POST /api/movements` (`SC-8`)

```mermaid
flowchart TD
    A["POST /api/movements"] --> B{"requireApiSession\n(checkOrigin + ADMIN/OPERATOR)"}
    B -- Falla --> B1["401 / 403 / 503"]
    B -- OK --> C["Derivar userId = session.sub"]
    C --> D{"parseJsonBody + Zod\n(type, quantity, productId, reason)"}
    D -- Invalido o delta 0 --> D1["400 VALIDATION_ERROR"]
    D -- Valido --> E["Iniciar prisma.$transaction"]
    E --> F{"Tipo de movimiento"}
    F -- "IN o ADJUSTMENT (+)" --> G["tx.product.update\nstock: increment(delta)"]
    F -- "OUT o ADJUSTMENT (-)" --> H["tx.product.updateMany\nwhere: id AND stock >= absDelta\ndata: stock decrement(absDelta)"]
    H --> I{"count === 0?"}
    I -- Si --> J["Verificar existencia producto"]
    J -- No existe --> K["Rollback -> 404 NOT_FOUND"]
    J -- Stock insuficiente --> L["Rollback -> 409 CONFLICT"]
    I -- No (count === 1) --> M["tx.movement.create\n(productId, userId, type, quantity, reason)"]
    G --> M
    M --> N["Commit transaccion"]
    N --> O["201 Created + movimiento y stock actualizado"]
```

### 3.3 Flujo seguro y de solo lectura de `POST /api/ai-assistant` (`SC-9`)

```mermaid
flowchart LR
    A["POST /api/ai-assistant"] --> B["requireApiSession\n(Origin + Sesion valida)"]
    B -- No autorizado --> E1["401 / 403"]
    B -- OK --> C["Validar prompt/contexto con Zod\n(Sin PII ni secretos)"]
    C -- Invalido --> E2["400 VALIDATION_ERROR"]
    C -- Valido --> D{"Proveedor IA\nconfigurado?"}
    D -- No --> F["Graceful Degradation:\n503 SERVICE_UNAVAILABLE"]
    D -- Si --> G["Consultar datos minimos\n(Solo lectura en Prisma)"]
    G --> H["Llamar proveedor IA\n(Timeout y manejo de errores)"]
    H --> I["200 OK: Sugerencia + disclaimer\n(Human-in-the-Loop, sin mutar BD)"]
```

---

## 4. Detalle por Ticket y Criterios de Aceptación (`SC-7`, `SC-8`, `SC-9`)

### 4.1 Ticket `SC-7`: API REST de Categorías, Productos y Consulta de Movimientos
- **Rama:** `feature/member-3-rest-api`
- **Endpoints implementados:**
  - `GET /api/categories` — Paginación (`page`, `pageSize`), búsqueda (`search` en `name`/`description`) y conteo `_count.products`. Roles: `ADMIN`, `OPERATOR`. (`200`)
  - `POST /api/categories` — Creación de categoría. Solo `ADMIN` + `checkOrigin`. (`201`, `400`, `401`, `403`, `409`)
  - `GET /api/categories/:id`, `PATCH /api/categories/:id`, `DELETE /api/categories/:id` — Detalle (`200`/`404`), actualización (`200`/`400`/`404`/`409`) y borrado (`204`, o `409` si tiene productos asociados).
  - `GET /api/products` — Paginación, `search` (`sku`, `name`) y filtro `categoryId`. Serializa `price` a `number`. (`200`)
  - `POST /api/products` — Creación de producto (`ADMIN` + `checkOrigin`). Verifica existencia de `categoryId` (`404 CATEGORY_NOT_FOUND`) y unicidad de `sku` (`409`). (`201`)
  - `GET /api/products/:id`, `PATCH /api/products/:id`, `DELETE /api/products/:id` — Detalle con categoría (`200`/`404`), actualización parcial sin permitir modificar `stock` (`updateProductSchema.omit({ stock: true })`), y borrado (`204`, o `409` si tiene movimientos).
  - `GET /api/movements` — Listado paginado con filtros `productId` y `type` (`IN`, `OUT`, `ADJUSTMENT`). (`200`)
- **Cumplimiento de criterios:**
  - Contrato uniforme `{ data, meta }` y `{ error: { code, message, details? } }`.
  - Validación Zod en servidor (`SEG-04`) y Prisma parametrizado (`SEG-05`).
  - RBAC estricto y validación de `Origin` (`SEG-03`, `SEG-06`).

### 4.2 Ticket `SC-8`: Registro Transaccional de Movimientos de Stock
- **Rama:** `feature/member-3-stock-movements`
- **Endpoint:** `POST /api/movements` (`src/app/api/movements/route.ts`)
- **Roles permitidos:** `ADMIN` y `OPERATOR` (con `checkOrigin: true`).
- **Códigos HTTP:**
  - `201 Created`: Movimiento registrado y stock actualizado atómicamente.
  - `400 Bad Request`: JSON inválido, `type` inválido, `quantity` inválido (ej. `<= 0` en `IN`/`OUT`, o `=== 0` en `ADJUSTMENT`).
  - `401 Unauthorized` / `403 Forbidden`: Sin sesión o `Origin` no permitido.
  - `404 Not Found`: `productId` no existe.
  - `409 Conflict`: Intento de `OUT` o `ADJUSTMENT` negativo mayor al `stock` actual (protección contra stock negativo y concurrencia).
  - `503 Service Unavailable`: Base de datos o autenticación no disponible.
- **Cumplimiento de criterios:**
  - `userId` derivado exclusivamente de `auth.session.sub` (nunca del body).
  - Transacción atómica `prisma.$transaction` + `updateMany` condicional (`stock >= absDelta`).

### 4.3 Ticket `SC-9`: Asistente de IA Opcional (Solo Lectura)
- **Rama:** `feature/member-3-ai-assistant`
- **Endpoint:** `POST /api/ai-assistant` (`src/app/api/ai-assistant/route.ts`)
- **Roles permitidos:** `ADMIN` y `OPERATOR` (con `checkOrigin: true`).
- **Códigos HTTP:**
  - `200 OK`: Sugerencia generada (ej. recomendación de reposición o descripción de producto) con advertencia *Human-in-the-Loop*.
  - `400 Bad Request`: Payload inválido según esquema Zod.
  - `401 Unauthorized` / `403 Forbidden`: Sin sesión o `Origin` no permitido.
  - `503 Service Unavailable`: Proveedor de IA no configurado (*Graceful Degradation*) o temporalmente inaccesible.
- **Cumplimiento de criterios:**
  - Cero mutaciones a la base de datos.
  - No envío de datos personales (PII) ni secretos al proveedor externo.
  - El sistema completo funciona sin errores fatales si no hay credenciales de IA.

---

## 5. Banco de Preguntas y Respuestas para la Defensa

**1. ¿Por qué no permiten modificar el campo `stock` directamente en `PATCH /api/products/:id`?**  
> **Respuesta:** Porque en un sistema de inventario auditable todo cambio de cantidad debe dejar rastro de quién lo hizo, cuándo y por qué. Por eso `updateProductSchema` usa `.omit({ stock: true })` y cualquier cambio de stock se canaliza obligatoriamente por `POST /api/movements`.

**2. ¿Cómo garantizan que dos peticiones simultáneas de salida (`OUT`) no dejen el stock en negativo?**  
> **Respuesta:** Usamos `prisma.$transaction` junto con una actualización condicional atómica (`tx.product.updateMany` con `where: { id, stock: { gte: absDelta } }`). PostgreSQL evalúa la condición y descuenta el stock en una sola operación atómica. Si `count === 0` por falta de stock, hacemos rollback y devolvemos `409 CONFLICT`.

**3. ¿Por qué el `userId` del movimiento no se envía en el JSON del frontend?**  
> **Respuesta:** Porque un atacante podría interceptar la petición y suplantar el ID de otro usuario. El servidor deriva `userId` directamente de `auth.session.sub`, que proviene de la cookie `httpOnly` firmada con HMAC-SHA256.

**4. ¿Qué diferencia hay entre `401 Unauthorized` y `403 Forbidden` en su API?**  
> **Respuesta:** `401` significa que el usuario **no está autenticado** (no tiene cookie válida o expiró). `403` significa que **sí sabemos quién es** (o que falló la verificación de `Origin` CSRF), pero **no tiene permisos** para esa acción (por ejemplo, un `OPERATOR` intentando crear un producto que solo puede crear `ADMIN`).

**5. ¿Para qué sirve Zod en el backend si React Hook Form ya valida en el frontend?**  
> **Respuesta:** La validación del frontend es solo para experiencia de usuario (UX). Un usuario malicioso puede enviar peticiones HTTP directas con Postman, `curl` o PowerShell saltándose el navegador. Zod en el servidor (`SEG-04`) garantiza que ningún dato malformado llegue a la lógica de negocio ni a Prisma.

**6. ¿Cómo previenen ataques de Inyección SQL (`SEG-05`)?**  
> **Respuesta:** Todas las operaciones usan Prisma ORM, que genera consultas parametrizadas (*prepared statements*) en PostgreSQL. Los parámetros de búsqueda o filtros nunca se concatenan como strings SQL.

**7. ¿Cómo protegen los endpoints de mutación contra CSRF (`SEG-06`)?**  
> **Respuesta:** Combinamos dos capas: la cookie de sesión usa `SameSite=Lax` y, además, `requireApiSession` con `checkOrigin: true` valida mediante `hasTrustedOrigin` que el header `Origin` de la petición coincida con `APP_URL`.

**8. ¿Qué pasa si se intenta eliminar una categoría que tiene productos o un producto que tiene movimientos?**  
> **Respuesta:** Las claves foráneas en PostgreSQL restringen el borrado para preservar la integridad histórica de la auditoría. Prisma lanza el error `P2003` y nuestro helper `handlePrismaError` lo traduce a un `409 CONFLICT` con un mensaje claro.

**9. ¿Qué es el patrón *Human-in-the-Loop* en `SC-9` y por qué lo aplicaron?**  
> **Respuesta:** Significa que la IA solo sugiere (borradores de descripción o alertas de reposición), pero nunca modifica la base de datos por sí sola. Siempre requiere que un humano autorizado revise y confirme la acción, evitando errores o alucinaciones en el inventario real.

**10. ¿Qué ocurre si el proyecto se despliega sin configurar una API key de IA?**  
> **Respuesta:** Aplicamos *Graceful Degradation*: el resto de StockControl sigue funcionando con normalidad y `POST /api/ai-assistant` responde de forma controlada con `503 SERVICE_UNAVAILABLE` sin exponer trazas internas ni romper la aplicación.
