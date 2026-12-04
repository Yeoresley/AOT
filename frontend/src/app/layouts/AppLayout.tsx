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
    <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} content={dashboardHelp} />
  </div>;
}
