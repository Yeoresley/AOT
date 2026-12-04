# Exportaciones manuales de Rapitrans OT

## Regla de la primera etapa

Rapitrans OT genera y conserva los ficheros. La importación en Zoho, Versat o cualquier sistema externo se realiza manualmente y no se considera aceptada automáticamente.

Una factura puede aparecer en una nueva versión si el fichero anterior fue rechazado, quedó incompleto o necesita corrección. AOT no bloquea una factura solamente porque el archivo haya sido generado o descargado.

## Trazabilidad que conoce AOT

- `GENERATED`: se creó el archivo.
- `DOWNLOADED`: reservado para registrar una descarga explícita en una futura iteración.
- `REGENERATED`: reservado para versiones corregidas.

La importación, aceptación o rechazo en Zoho no se marca por factura en esta etapa. El historial se conserva por lote, con período, usuario, archivo, versión, cantidad de registros y hash.

## Contratos externos pendientes

- `ZOHO_INVOICES`: plantilla inicial canónica de AOT; debe validarse con el archivo real de importación de Zoho.
- `VERSAT_OUT`: plantilla canónica de salidas con código AOT y columna de código externo; debe ajustarse al formato confirmado por CIVersat antes de usarla para importación contable.
- `INVENTORY_SUMMARY`: resumen de salidas del taller por fecha, producto y almacén.

No se deben presentar las plantillas canónicas como formatos contables certificados hasta probarlas con una importación controlada.
