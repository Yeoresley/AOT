# Operación de AOT para talleres

## Principio

AOT controla el ciclo operativo del vehículo y conserva evidencia de cada decisión. No sustituye la revisión de la Contadora, la validación fiscal ni la certificación que pueda ser exigible al sistema contable.

## Ciclo de la orden

```text
RECEIVED → DIAGNOSIS → ESTIMATE_PENDING → AUTHORIZED
          → WAITING_PARTS → IN_PROGRESS → QUALITY_CHECK
          → READY_FOR_DELIVERY → DELIVERED → PENDING_CLOSURE → CLOSED
```

También se conservan `OPEN` y `CANCELED` para compatibilidad y excepciones controladas.

Cada transición registra usuario, fecha, estado anterior, estado nuevo y observación. La autorización guarda además una referencia del cliente o documento interno.

## Recepción mínima

Al abrir la orden se recomienda registrar matrícula, cliente, vehículo, kilometraje de entrada, combustible, daños visibles, trazabilidad inicial, fotografías y observaciones de recepción. El kilometraje, combustible y observaciones quedan asociados a la orden, no se sobrescriben con cambios posteriores.

## Tasas de cambio

AOT utiliza únicamente dos tasas:

| Tasa | Uso |
| --- | --- |
| `BCC` | Tasa oficial que la organización haya registrado para la fecha y operación aplicable. |
| `TCT` | Tasa interna de trabajo aprobada para operaciones fuera del circuito bancario o para referencias internas. |

La tasa debe registrarse con fecha, fuente, responsable y observación. Al emitir una factura se selecciona BCC o TCT, se busca la tasa vigente más reciente y se guarda en la factura el tipo y el valor utilizado.

No se debe:

- sobrescribir una tasa histórica;
- convertir automáticamente una factura ya emitida;
- usar una tasa informal sin identificarla como TCT;
- mezclar monedas en un cobro;
- presentar TCT como tasa oficial;
- usar una tasa fija codificada en el programa.

## Control de inventario

Los movimientos deben quedar asociados al `InventoryStock` del artículo y almacén correctos. Las salidas de una orden se realizan dentro de la misma transacción que actualiza la existencia. El kardex y la existencia deben reconciliarse periódicamente mediante conteo físico y ajuste autorizado.

## Preparación para producción

Las aprobaciones y el portal externo ya cuentan con API, persistencia, autenticación y pruebas E2E locales. Antes de producción deben completarse la política de numeración fiscal, impuestos, permisos, respaldos, restauración, integración contable y aceptación de la Contadora. Las pruebas locales no constituyen certificación legal ni contable.

La salida queda condicionada a esta evidencia mínima:

1. `npm audit` sin vulnerabilidades en `backend` y `frontend`.
2. `npm run build`, `npm run typecheck` y `npm run lint` exitosos en backend.
3. `npm run build` exitoso en frontend.
4. `npm run test:e2e` exitoso contra una base de prueba restaurable.
5. Prueba documentada de respaldo y restauración, con aprobación de la Contadora y del responsable fiscal.
6. Cambio de las credenciales `admin` y de todos los secretos de desarrollo antes de abrir el sistema a red.
