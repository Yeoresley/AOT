import { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../shared/auth/AuthContext';
import { HelpContent, HelpModal } from '../../shared/ui/HelpModal';
import { Icon, IconName } from '../../shared/ui/Icon';

type MenuItem = { to: string; label: string; icon: IconName };
type MenuGroup = { label: string; icon: IconName; items: MenuItem[] };

const menuGroups: MenuGroup[] = [
  { label: 'Operación', icon: 'clipboard', items: [{ to: '/', label: 'Dashboard', icon: 'home' }, { to: '/work-orders', label: 'Órdenes de trabajo', icon: 'clipboard' }] },
  { label: 'Inventario', icon: 'boxes', items: [{ to: '/catalogs', label: 'Catálogos', icon: 'database' }, { to: '/inventory', label: 'Inventario y kardex', icon: 'boxes' }, { to: '/purchasing', label: 'Compras', icon: 'shopping' }] },
  { label: 'Finanzas', icon: 'receipt', items: [{ to: '/billing', label: 'Facturación', icon: 'receipt' }, { to: '/receivables', label: 'Cuentas por cobrar', icon: 'wallet' }, { to: '/reports', label: 'Reportes', icon: 'chart' }] },
  { label: 'Integraciones', icon: 'globe', items: [{ to: '/exports', label: 'Exportaciones', icon: 'download' }, { to: '/external-portal', label: 'Portal externo', icon: 'globe' }] },
  { label: 'Control y seguridad', icon: 'shield', items: [{ to: '/analytics', label: 'Análisis operativo', icon: 'chart' }, { to: '/approvals', label: 'Aprobaciones', icon: 'check' }, { to: '/security', label: 'Seguridad y auditoría', icon: 'shield' }] },
];

const dashboardHelp: HelpContent = {
  title: 'Navegación de Rapitrans OT',
  objective: 'Orientarte en el ciclo del taller sin perder el contexto de la pantalla actual.',
  steps: ['Usa el Dashboard para consultar la situación diaria y mensual.', 'Abre Órdenes de trabajo para registrar y seguir la reparación.', 'Usa Inventario para entradas, salidas, transferencias, ajustes y kardex.', 'Genera archivos desde Exportaciones y conserva el historial del lote.', 'Consulta Reportes para análisis y descargas XLSX o PDF.'],
  example: 'Una salida de almacén por consumo se registra desde la OT; luego aparece en Inventario, Reportes y Exportaciones.',
  warning: 'Las transferencias entre almacenes no deben registrarse como ajustes.',
};

const contextualHelp: Array<{ match: (path: string) => boolean; content: HelpContent }> = [
  { match: (path) => path.startsWith('/work-orders'), content: { title: 'Órdenes de trabajo', objective: 'Controlar la reparación desde la recepción del vehículo hasta la salida y el cierre.', steps: ['Crea la OT con taller, cliente, vehículo y evidencia inicial.', 'Desde el listado abre Agregar trabajo para registrar mano de obra, herramientas, insumos con existencia y servicios.', 'Avanza el estado solo cuando la etapa esté documentada; usa Observación para dejar el hecho que justifica el cambio.', 'Consulta Costeo antes de autorizar, entregar o cerrar.'], example: 'En Diagnóstico: “Se revisó el sistema de frenos; se detectó desgaste en pastillas delanteras y se solicita presupuesto”.', warning: 'Los insumos se descuentan del almacén al guardar el trabajo; la cantidad no puede superar la existencia.' } },
  { match: (path) => path.startsWith('/catalogs/inventory'), content: { title: 'Catálogos de inventario', objective: 'Mantener los almacenes y productos con sus códigos AOT, Versat y TKC.', steps: ['Crea primero el almacén y sus códigos externos.', 'Crea el producto con SKU, unidad y costos de referencia.', 'Usa Editar para corregir datos maestros.', 'Desactiva únicamente un registro sin existencia; la trazabilidad histórica se conserva.'], example: 'Un filtro puede tener SKU AOT, código Versat y código TKC diferentes, pero representa un mismo producto.', warning: 'No se elimina físicamente un registro que tenga movimientos o historia.' } },
  { match: (path) => path.startsWith('/catalogs'), content: { title: 'Catálogos del taller', objective: 'Definir los datos maestros que alimentan las OT, el costeo y las tasas monetarias.', steps: ['Selecciona el subcatálogo que deseas administrar.', 'Usa Nuevo registro para abrir el formulario contextual.', 'Edita los datos desde la ventana emergente y guarda.', 'Mantén activos solo los registros que se utilizarán en la operación.'], warning: 'Los catálogos son la base del costeo: revisa unidad, código y tasa antes de iniciar operaciones.' } },
  { match: (path) => path.startsWith('/inventory'), content: { title: 'Movimientos e inventario', objective: 'Registrar entradas, salidas, ajustes y transferencias manteniendo el kardex.', steps: ['Selecciona el producto; para una salida solo aparecen almacenes con existencia.', 'Revisa la existencia disponible y registra la cantidad.', 'Usa transferencia entre almacenes cuando cambia el destino; no la registres como ajuste.', 'Consulta el historial para verificar saldo, documento y costo.'], warning: 'El backend también valida que una salida o consumo no deje existencia negativa.' } },
  { match: (path) => path.startsWith('/purchasing'), content: { title: 'Compras y proveedores', objective: 'Planificar el abastecimiento y conservar el ciclo de la orden de compra.', steps: ['Registra o selecciona el proveedor de insumos o servicios.', 'Crea la OC: queda en Borrador y todavía es editable.', 'Envíala a aprobación; después se emite al proveedor.', 'Registra recepción parcial o total, concilia factura y cierra.'], example: 'DRAFT significa “preparada en AOT”, no que haya sido aprobada ni enviada al proveedor.', warning: 'La recepción de insumos debe generar la entrada de inventario una sola vez.' } },
  { match: (path) => path.startsWith('/reports'), content: { title: 'Reportes', objective: 'Analizar resultados en pantalla y exportar evidencia en XLSX o PDF.', steps: ['Selecciona el tipo de reporte y el período.', 'Actualiza la vista para revisar los datos.', 'Exporta el formato requerido para compartir o archivar.', 'Conserva el período y los filtros usados para reproducibilidad.'] } },
  { match: (path) => path.startsWith('/exports'), content: { title: 'Exportaciones', objective: 'Crear archivos manuales para Versat, TKC y Zoho con trazabilidad.', steps: ['Selecciona el archivo y rango de fechas.', 'Genera y descarga el lote.', 'Prueba la importación en el sistema externo.', 'Si es rechazado, corrige y genera una nueva versión; AOT no supone aceptación automática.'] } },
  { match: (path) => path.startsWith('/billing'), content: { title: 'Facturación', objective: 'Emitir y controlar las facturas de una OT en sus monedas correspondientes.', steps: ['Revisa el costeo cerrado de la OT.', 'Emite las facturas necesarias según la configuración monetaria.', 'Verifica los importes y el estado antes de exportar.', 'Envía los saldos a Cuentas por cobrar.'] } },
  { match: (path) => path.startsWith('/receivables'), content: { title: 'Cuentas por cobrar', objective: 'Registrar cobros sin mezclar saldos USD y CUP.', steps: ['Identifica la factura y la moneda.', 'Registra el importe cobrado y la forma de pago.', 'Usa la referencia para recibo o transferencia.', 'Revisa el saldo pendiente y los cobros históricos.'], warning: 'El sistema conserva USD y CUP por separado.' } },
  { match: (path) => path.startsWith('/approvals'), content: { title: 'Aprobaciones', objective: 'Separar la preparación de una operación de su autorización.', steps: ['Selecciona el flujo y referencia la entidad.', 'El aprobador revisa la evidencia y decide.', 'Una aprobación completa permite continuar el proceso.', 'Una solicitud rechazada debe corregirse y volver a solicitarse.'], warning: 'La aprobación no reemplaza la evidencia contable o fiscal.' } },
  { match: (path) => path.startsWith('/security'), content: { title: 'Seguridad y auditoría', objective: 'Controlar accesos, permisos y evidencia de operaciones sensibles.', steps: ['Revisa usuarios y roles.', 'Asigna solo los permisos necesarios.', 'Consulta la auditoría ante una incidencia.', 'Mantén la separación de funciones en aprobaciones y cierres.'], warning: 'La autorización efectiva se valida en el backend.' } },
  { match: (path) => path.startsWith('/external-portal'), content: { title: 'Portal externo', objective: 'Permitir al cliente consultar únicamente sus órdenes autorizadas.', steps: ['Inicia sesión con la cuenta del cliente.', 'Consulta el folio de la OT.', 'Revisa estado, vehículo, taller e historial.', 'No expongas costos o datos de otras entidades.'] } },
  { match: (path) => path.startsWith('/analytics'), content: { title: 'Análisis operativo', objective: 'Consultar indicadores de actividad, costos y facturación.', steps: ['Lee las tarjetas principales.', 'Compara la actividad reciente con los costos.', 'Usa Reportes para profundizar por período.', 'Investiga diferencias antes de tomar decisiones.'] } },
];

export function AppLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('rapitrans.sidebar') === 'collapsed');
  const [dark, setDark] = useState(() => localStorage.getItem('rapitrans.theme') === 'dark');
  const [helpOpen, setHelpOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => Object.fromEntries(menuGroups.map((group) => [group.label, true])));

  useEffect(() => { localStorage.setItem('rapitrans.sidebar', collapsed ? 'collapsed' : 'expanded'); }, [collapsed]);
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; localStorage.setItem('rapitrans.theme', dark ? 'dark' : 'light'); }, [dark]);
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  async function handleLogout() { await signOut(); navigate('/login', { replace: true }); }
  const currentLabel = useMemo(() => menuGroups.flatMap((group) => group.items).find((item) => item.to !== '/' && location.pathname.startsWith(item.to))?.label ?? 'Dashboard', [location.pathname]);
  const currentHelp = useMemo(() => contextualHelp.find((item) => item.match(location.pathname))?.content ?? dashboardHelp, [location.pathname]);

  return <div className={`app-shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
    <aside className={`app-sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
      <div className="brand-lockup"><span className="brand-mark">R</span><span className="brand-copy"><strong>Rapitrans OT</strong><small>Órdenes de trabajo</small></span></div>
      <nav className="app-nav" aria-label="Navegación principal">
        {menuGroups.map((group) => {
          const groupActive = group.items.some((item) => item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to));
          return <section className="nav-group" key={group.label}>
            <button type="button" className={`nav-group-title ${groupActive ? 'is-active' : ''}`} aria-expanded={openGroups[group.label]} onClick={() => setOpenGroups((current) => ({ ...current, [group.label]: !current[group.label] }))}><Icon name={group.icon} size={16} /><span>{group.label}</span><Icon name="chevron" size={15} className={openGroups[group.label] ? 'rotate-180' : ''} /></button>
            {openGroups[group.label] && <div className="nav-items">{group.items.map((item) => <NavLink key={item.to} end={item.to === '/'} title={collapsed ? item.label : undefined} className={({ isActive }) => `nav-item ${isActive ? 'is-active' : ''}`} to={item.to}><Icon name={item.icon} size={18} /><span>{item.label}</span></NavLink>)}</div>}
          </section>;
        })}
      </nav>
      <div className="sidebar-footer"><button type="button" className="nav-item" title={collapsed ? 'Ayuda contextual' : undefined} onClick={() => setHelpOpen(true)}><Icon name="help" size={18} /><span>Ayuda contextual</span></button><button type="button" className="nav-item" title={collapsed ? 'Cerrar sesión' : undefined} onClick={handleLogout}><Icon name="logout" size={18} /><span>Cerrar sesión</span></button></div>
    </aside>
    <main className="app-main">
      <header className="app-header"><div className="header-left"><button type="button" className="header-icon mobile-menu-button" aria-label="Abrir menú" onClick={() => setMobileOpen(true)}><Icon name="menu" /></button><button type="button" className="header-icon desktop-collapse-button" aria-label={collapsed ? 'Expandir menú' : 'Contraer menú'} onClick={() => setCollapsed((value) => !value)}><Icon name="menu" /></button><div><p className="breadcrumb">Rapitrans OT <span>/</span> {currentLabel}</p><h1>{currentLabel}</h1></div></div><div className="header-actions"><label className="global-search"><Icon name="search" size={17} /><input aria-label="Buscar" placeholder="Buscar en AOT" /></label><button type="button" className="header-icon" aria-label={dark ? 'Usar tema claro' : 'Usar tema oscuro'} onClick={() => setDark((value) => !value)}><Icon name={dark ? 'sun' : 'moon'} size={18} /></button><button type="button" className="header-icon" aria-label="Abrir ayuda" onClick={() => setHelpOpen(true)}><Icon name="help" size={18} /></button><button type="button" className="header-icon" aria-label="Notificaciones"><Icon name="bell" size={18} /></button><div className="user-chip"><span className="avatar">{user?.fullName?.slice(0, 1).toUpperCase()}</span><span>{user?.fullName}</span></div></div></header>
      <div className="app-content"><Outlet /></div>
    </main>
    {mobileOpen && <button type="button" aria-label="Cerrar menú" className="sidebar-scrim" onClick={() => setMobileOpen(false)} />}
    <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} content={currentHelp} />
  </div>;
}
