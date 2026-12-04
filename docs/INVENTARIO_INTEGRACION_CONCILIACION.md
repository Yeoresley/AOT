# Inventario, TKC y Versat

## Principio operativo

- AOT es el origen de los consumos de las órdenes de trabajo.
- Versat conserva la referencia contable en CUP.
- TKC conserva la referencia operativa en USD y sus almacenes.
- AOT no sustituye a Versat ni a TKC: conserva las equivalencias y emite los ficheros de intercambio.

## Catálogo maestro

Cada producto debe tener:

- `sku`: código interno AOT.
- `versatCode`: código del producto en Versat.
- `tkcCode`: código del producto en TKC.
- unidad de medida y costos base USD/CUP.

Cada almacén puede conservar el código interno, el código Versat y el código TKC. No se debe exportar a Versat mientras falte el código externo del producto o del almacén.

## Movimientos

- Entrada: incrementa el saldo y recalcula el costo promedio.
- Salida: reduce el saldo y conserva el costo promedio del almacén.
- Ajuste: reemplaza el saldo por el conteo físico y exige razón y referencia.
- Transferencia: crea una salida en origen y una entrada en destino dentro de la misma transacción, con el mismo número de transferencia.

Las transferencias nunca deben registrarse como ajustes.

## Conciliación

1. Exportar desde Versat o TKC el saldo del período.
2. Preparar un CSV UTF-8 con `codigo_aot`, `codigo_tkc` o `codigo_versat`, `almacen` y `existencia`.
3. Importarlo desde Inventario → Conciliación.
4. Revisar las diferencias entre el saldo externo y AOT.
5. Investigar primero códigos, almacenes, unidades y movimientos pendientes.
6. Registrar un ajuste autorizado únicamente cuando exista evidencia documental.

La conciliación es una fotografía de control: guardar una conciliación no modifica existencias.

## Exportación Versat

La exportación de salidas exige que cada producto y almacén tenga código Versat. El archivo se genera como lote XLSX y queda auditado en AOT. La importación en Versat continúa siendo manual hasta validar el formato real con CIVersat.

## Próxima validación externa

Antes de producción se debe probar un archivo real de Versat y un cierre real de TKC, confirmar encabezados, separadores, fechas, unidades, decimales y reglas de aceptación, y conservar el resultado como evidencia del piloto.
