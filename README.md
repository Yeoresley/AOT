# Sistema Empresarial de Órdenes de Trabajo - Taller Automotriz (Rapitrans)

Este repositorio contiene una base empresarial para el control integral de talleres automotrices, con separación de costos y facturación en USD/CUP y trazabilidad de las tasas operativas BCC/TCT.

- **Backend:** NestJS + Prisma + MariaDB
- **Frontend:** React + TypeScript + Tailwind CSS + shadcn/ui
- **Seguridad:** JWT access/refresh + RBAC granular
- **Reportes:** base lista para PDF/Excel
- **Módulos operativos:** inventario, compras, facturación, cuentas por cobrar, aprobaciones multinivel, indicadores gerenciales y portal externo de consulta.

La solución está diseñada para evolucionar a módulos futuros sin romper el núcleo de órdenes de trabajo, usando outbox/eventos de dominio y bounded contexts.

## Documentación de diseño y arranque

Ver documento principal: `docs/solution-blueprint.md`.

## Desarrollo local

Requisitos: Node.js 18+, MariaDB 10.6+ y npm. Crea una base `rapitrans_workshop` en MariaDB y copia `backend/.env.example` como `backend/.env`; ajusta usuario, contraseña y secretos JWT. No reutilices los secretos de desarrollo en un servidor.

Desde la raíz del repositorio, instala y prepara el backend:

```powershell
cd backend
npm install
npm run prisma:deploy
cd ..
npm install
npm run seed
```

`npm run seed` crea datos de demostración y la cuenta inicial `admin` / `Admin#2026`; cambia esa contraseña antes de exponer la aplicación fuera del equipo local. Inicia el backend con `cd backend; npm run start:dev` y, en otra terminal, el frontend con `cd frontend; npm install; npm run dev`. El frontend usa `http://localhost:3000/api/v1` por defecto; se puede cambiar con `frontend/.env` a partir de `.env.example`.

El backend genera el cliente Prisma desde `../prisma/schema.prisma`. Para el servidor configura las variables de entorno, ejecuta `npm run prisma:deploy` desde `backend` y compila las aplicaciones; no copies `.env` ni `node_modules`.

Para validar localmente el sistema con el backend activo y una base de prueba preparada, ejecuta `cd backend; npm run test:e2e`. El smoke E2E cubre login interno, dashboard, catálogo de tasas, aprobaciones, creación de usuario del portal y aislamiento por cliente. Antes de cualquier despliegue ejecuta además `npm audit` en `backend` y `frontend`; ambos proyectos deben quedar sin vulnerabilidades.

Las herramientas y AFT calculan el desgaste por hora con una base de 192 horas mensuales (2 304 horas anuales): valor × depreciación anual ÷ 2 304. El inventario se controla por almacén; los ajustes de conteo físico aceptan saldo cero. La importación de datos de Versat requiere mapear primero una exportación de ejemplo.

## Sincronización local con FOT-Rapitrans

AOT puede leer la salida local de FOT-Rapitrans sin subir documentos ni exponer el directorio de entrada. FOT genera en cada corrida `AOT/aot_fot_sync.json`, un contrato versionado que conserva el archivo, hoja y fila de origen.

La sincronización es repetible y por defecto sólo simula:

```powershell
cd X:\ChatGPT\codex\2026-12-04\code-review-guidelines-coordinate-a-private\work\AOT
$env:DATABASE_URL = 'mysql://root:root@127.0.0.1:3307/aot_clean'
npm run sync:fot -- --source 'X:\ChatGPT\FOT_Rapi\Salidas'
```

Para aplicar en una base de staging local, añade `--apply` después de revisar el resultado. El proceso crea o reutiliza clientes, vehículos, órdenes, facturas en revisión e insumos por SKU; no convierte el consumo histórico en stock actual, no registra movimientos de almacén y no inventa una tasa BCC/TCT. Las órdenes importadas quedan en `PENDING_CLOSURE`, y las filas sin código o sin chapa válida se conservan como advertencias de trazabilidad.

El flujo principal permite recibir el vehículo y abrir la OT, avanzar por diagnóstico, presupuesto, autorización, reparación, control de calidad, entrega y cierre; registrar trabajos y recursos; documentar a quién se entrega; emitir documentos en USD y CUP con una tasa BCC o TCT congelada; y registrar cobros parciales o totales por separado. Los números de factura que genera la aplicación son identificadores internos; antes de producción deben ajustarse a la numeración y requisitos fiscales aplicables.

Las únicas tasas de cambio operativas de AOT son:

- `BCC`: tasa oficial registrada para la operación.
- `TCT`: tasa de trabajo interno definida y aprobada por la organización.

Cada tasa se registra por fecha, fuente, responsable y observación. La tasa aplicada a una factura se guarda como una instantánea y no cambia si posteriormente se actualiza el catálogo de tasas. AOT no calcula ni introduce automáticamente una tercera tasa.

Las aprobaciones se configuran por flujo y niveles, y cada decisión conserva usuario, nivel, fecha, decisión y observación. El portal externo usa credenciales separadas y sólo permite consultar órdenes pertenecientes al cliente del usuario autenticado; no expone costos internos, inventario ni observaciones privadas.
