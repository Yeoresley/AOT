import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../shared/auth/AuthContext';

const groups = [
  { label: 'Operación', items: [{ to: '/', label: 'Dashboard' }, { to: '/work-orders', label: 'Órdenes de trabajo' }] },
  { label: 'Maestros y almacén', items: [{ to: '/catalogs', label: 'Catálogos' }, { to: '/inventory', label: 'Inventario' }, { to: '/purchasing', label: 'Compras' }] },
  { label: 'Finanzas', items: [{ to: '/billing', label: 'Facturación' }, { to: '/receivables', label: 'Cuentas por cobrar' }, { to: '/reports', label: 'Reportes' }] },
  { label: 'Control', items: [{ to: '/analytics', label: 'Indicadores' }, { to: '/approvals', label: 'Aprobaciones' }, { to: '/external-portal', label: 'Portal externo' }] },
];

export function AppLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await signOut();
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[250px_1fr]">
      <aside className="bg-slate-900 p-4 text-white lg:min-h-screen">
        <h1 className="mb-6 text-xl font-bold">Rapitrans ERP</h1>
        <nav className="space-y-5" aria-label="Navegación principal">
          {groups.map((group) => <div key={group.label}><p className="mb-2 px-3 text-[0.68rem] font-semibold uppercase tracking-wider text-slate-400">{group.label}</p><div className="space-y-1">{group.items.map((item) => <NavLink key={item.to} end={item.to === '/'} className={({ isActive }) => `block rounded-lg px-3 py-2 text-sm transition ${isActive ? 'bg-blue-600 text-white' : 'text-slate-200 hover:bg-slate-800'}`} to={item.to}>{item.label}</NavLink>)}</div></div>)}
        </nav>
      </aside>
      <main>
        <header className="bg-white border-b px-6 py-3 flex justify-between">
          <span className="font-semibold">Gestión Taller Automotriz</span>
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-500">{user?.fullName}</span>
            <button className="text-sm text-slate-500 hover:text-slate-900" onClick={handleLogout}>Salir</button>
          </div>
        </header>
        <div className="p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
