# Rapitrans OT Portable

1. Descomprima todo el paquete en una carpeta local, por ejemplo `C:\RapitransOT`.
2. Ejecute `scripts\Iniciar Rapitrans OT.cmd`.
3. Abra `http://127.0.0.1:5173/login` si el navegador no se abre automáticamente.
4. Para detenerlo, ejecute `scripts\Detener Rapitrans OT.cmd`.

El paquete contiene Node.js, MariaDB, el backend, el frontend y una base piloto inicial. No requiere instalar Node, npm, MariaDB, Docker ni herramientas adicionales.

La base se inicializa la primera vez dentro de `database\data`. No borre esa carpeta si desea conservar los datos del piloto. Los logs están en `runtime\logs`.

Antes de exponerlo a una red, cambie los secretos definidos en `scripts\start-aot.ps1`, limite el acceso al equipo o LAN autorizada y configure HTTPS mediante un proxy de red. Esta edición es para piloto local/LAN; no es un despliegue público de Internet.
