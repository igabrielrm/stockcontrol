# Movimientos de Stock y Control de Concurrencia

## Transacción atómica en Prisma

La creación de movimientos (`POST /api/movements`) delega la lógica de negocio a `recordStockMovement` en `src/lib/services/stock-movement.ts`, que ejecuta la actualización de `Product.stock` y la inserción en `Movement` dentro de una única transacción `prisma.$transaction(async (tx) => { ... })`.

- El `userId` nunca se acepta en el payload (`createMovementSchema` usa `.strict()` y rechaza cualquier campo desconocido como `userId` con `400 VALIDATION_ERROR`).
- El actor se obtiene exclusivamente de la sesión verificada (`auth.session.sub`).
- Para `IN` y `OUT`, `quantity` debe ser `> 0`; para `ADJUSTMENT`, `quantity` debe ser `!== 0` (permite ajustes positivos o negativos).

## Guardia de concurrencia con `updateMany` condicional

Cuando el desplazamiento calculado `delta` es negativo (`OUT` o `ADJUSTMENT` negativo), no se lee el stock primero para decidir en memoria (lo que provocaría condiciones de carrera TOCTOU). En su lugar se ejecuta una actualización atómica condicional en PostgreSQL:

```ts
const absDelta = Math.abs(delta);
const updated = await tx.product.updateMany({
  where: { id: productId, stock: { gte: absDelta } },
  data: { stock: { decrement: absDelta } }
});
```

Si dos peticiones concurrentes intentan descontar `4` unidades cuando el stock es `5`:
1. PostgreSQL toma el bloqueo de fila sobre el producto para la primera transacción, verifica `stock >= 4`, decrementa a `1` (`updated.count === 1`) y registra el movimiento.
2. La segunda transacción evalúa `where: { id: productId, stock: { gte: 4 } }` contra el valor ya comprometido (`1`), obtiene `updated.count === 0`, consulta si el producto existe y lanza `InsufficientStockError` (`409 INSUFFICIENT_STOCK`).

## Comportamiento de rollback

Si ocurre cualquier error dentro de `prisma.$transaction` (`ProductNotFoundError`, `InsufficientStockError`, o un error de base de datos), Prisma revierte automáticamente toda la transacción:
- No se modifica `Product.stock`.
- No se inserta ningún registro en `Movement`.

## Ejecución de la prueba de concurrencia

Con la base de datos sembrada y el servidor ejecutándose en `http://localhost:3000` (`npm run dev` o `npm run start`):

```bash
node scripts/test-movements-concurrency.mjs
```

El script valida el rechazo de `userId`, movimientos `IN`/`OUT`/`ADJUSTMENT`, rechazo por stock insuficiente (`409 INSUFFICIENT_STOCK`), dos `OUT` simultáneos con `Promise.all`, ausencia de movimientos en operaciones fallidas, y limpia los datos temporales en `finally`.
