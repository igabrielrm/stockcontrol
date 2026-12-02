# SC-9: Asistente IA de Inventario (`AI Assistant`)

## Arquitectura general

El asistente de inventario de StockControl está diseñado bajo un enfoque **read-only**, **opt-in** y con **revisión humana obligatoria** (*human-in-the-loop*):

- **Servicio de dominio (`src/lib/services/ai-assistant.ts`)**:
  - `isAiAssistantEnabled()`: habilitado por defecto salvo que `AI_ASSISTANT_ENABLED="false"`.
  - `isExternalProviderApproved()`: solo retorna `true` cuando `AI_EXTERNAL_PROVIDER_APPROVED="true"` y existen `AI_PROVIDER_URL` y `AI_PROVIDER_API_KEY`.
  - `generateInventorySuggestion(input)`:
    - Modo `restock_suggestions`: ejecuta una consulta **estrictamente de solo lectura** sobre `prisma.product.findMany` seleccionando únicamente campos no sensibles (`sku`, `name`, `stock`, `minStock`, `category.name`). Calcula los productos con `stock <= minStock` y sugiere una cantidad de reposición (`Math.max(minStock * 2 - stock, minStock, 5)`).
    - Modo `product_description`: genera un borrador estructurado de descripción de producto a partir de `{ productName, categoryName, sku, notes }` provistos por el usuario.
- **API Route (`src/app/api/ai-assistant/route.ts`)**:
  - `GET /api/ai-assistant`: protegido con `requireApiSession(request)`. Retorna estado del feature flag, configuración de proveedor externo, banderas de seguridad (`requiresHumanReview: true`, `mutatesInventory: false`) y `AI_LIMITATIONS`.
  - `POST /api/ai-assistant`: protegido con `requireApiSession(request, { roles: ["ADMIN", "OPERATOR"], checkOrigin: true })` y validado con Zod.
- **Interfaz de usuario (`src/app/dashboard/assistant/page.tsx`)**:
  - Accesible desde la navegación lateral (`AI Assistant` en `src/components/dashboard-shell.tsx`).
  - Muestra un banner visible con todas las limitaciones y el requisito explícito de revisión humana.
  - Permite alternar entre sugerencias de reposición y borradores de descripción, e incluye la opción de simular fallo del proveedor externo para validar la degradación controlada.

## Privacidad y guardrails de solo lectura

1. **Sin mutación automática de inventario**: el asistente nunca ejecuta `create`, `update`, `delete` ni movimientos de stock en la base de datos. Todas las respuestas incluyen `mutatesInventory: false` y `requiresHumanReview: true`.
2. **Minimización de datos**: jamás se consultan ni envían datos personales, usuarios, correos, credenciales ni secretos hacia proveedores externos.
3. **Aprobación explícita de proveedor externo**: si `AI_EXTERNAL_PROVIDER_APPROVED` no es `"true"`, el sistema opera exclusivamente con análisis determinístico local sin realizar peticiones salientes.

## Desactivación por Feature Flag

Para desactivar el asistente en cualquier entorno:

```env
AI_ASSISTANT_ENABLED="false"
```

Cuando está desactivado:
- `GET /api/ai-assistant` reporta `enabled: false`.
- `POST /api/ai-assistant` responde `503 FEATURE_DISABLED` junto con la lista `limitations`.
- La interfaz deshabilita el botón de envío y muestra el estado desactivado.

## Degradación controlada (Fallback)

Si `simulateProviderFailure` es `true`, o si el proveedor externo aprobado falla, responde con estado HTTP distinto de `2xx`, o excede el timeout de **6 segundos** (`AbortController`):
- El error se captura internamente sin lanzar `500`.
- Se retorna HTTP `200` con el análisis determinístico local, `source: "local_fallback"`, `degraded: true` y `providerWarning: "External AI provider is unavailable; showing local deterministic analysis instead."`.

## Contrato de API

### `GET /api/ai-assistant`

- **Autenticación**: sesión válida (`requireApiSession`).
- **Respuesta `200 OK`**:

```json
{
  "data": {
    "enabled": true,
    "externalProviderConfigured": false,
    "requiresHumanReview": true,
    "mutatesInventory": false,
    "limitations": [
      "Suggestions are informational only and never mutate inventory automatically.",
      "An authorized human user must review and approve any action before applying changes.",
      "No personal data, user records, or credentials are sent to external AI providers without explicit approval.",
      "External provider failures fall back gracefully to local deterministic analysis or can be disabled via AI_ASSISTANT_ENABLED=false."
    ]
  }
}
```

### `POST /api/ai-assistant`

- **Autenticación y CSRF**: sesión con rol `ADMIN` u `OPERATOR` y validación de origen (`checkOrigin: true`).
- **Cuerpo JSON**:
  - `mode`: `"restock_suggestions" | "product_description"`
  - `productName` *(requerido en `product_description`, mínimo 2 caracteres)*
  - `categoryName` *(opcional)*
  - `sku` *(opcional)*
  - `notes` *(opcional)*
  - `simulateProviderFailure` *(opcional, boolean)*
- **Respuestas**:
  - `200 OK`: `{ "data": { ...result, "requiresHumanReview": true, "mutatesInventory": false, "limitations": [...] } }`
  - `400 VALIDATION_ERROR` / `INVALID_JSON`: entrada inválida.
  - `401 UNAUTHORIZED` / `403 FORBIDDEN` / `403 ORIGIN_NOT_ALLOWED`: falla de autenticación, rol o origen.
  - `503 FEATURE_DISABLED`: cuando `AI_ASSISTANT_ENABLED="false"`.
