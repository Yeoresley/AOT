import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { http } from '../../shared/api/http';

interface Overview {
  workOrders: { open: number; closed: number; canceled: number; byStatus: Record<string, number> };
  last30Days: { received: number };
  today: { received: number; closed: number };
  month: { received: number; closed: number; invoiceCount: number; billedUsd: number; billedCup: number };
  costs: { totalUsd: number; totalCup: number; billedUsd: number; billedCup: number };
  invoicing: { invoiceCount: number; totalUsd: number; totalCup: number };
  receivables: { pendingUsd: number; pendingCup: number };
}

const money = (value: number) => Number(value).toLocaleString('es-CU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const statusLabels: Record<string, string> = { RECEIVED: 'Recibidas', DIAGNOSIS: 'Diagnóstico', ESTIMATE_PENDING: 'Presupuesto', AUTHORIZED: 'Autorizadas', WAITING_PARTS: 'Esperando piezas', IN_PROGRESS: 'En reparación', QUALITY_CHECK: 'Calidad', READY_FOR_DELIVERY: 'Listas para entrega', DELIVERED: 'Entregadas', PENDING_CLOSURE: 'Pendientes de cierre', CLOSED: 'Cerradas', CANCELED: 'Canceladas' };

export function DashboardPage() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    http.get<Overview>('/analytics/overview').then((response) => setOverview(response.data)).catch(() => setError('No se pudieron cargar los indicadores del taller.'));
  }, []);

  const cards = overview ? [
    ['OT abiertas', overview.workOrders.open, 'En ciclo activo'], ['Recibidas hoy', overview.today.received, 'Entrada del taller'], ['En reparación', overview.workOrders.byStatus.IN_PROGRESS ?? 0, 'Trabajo activo'], ['Listas para entrega', overview.workOrders.byStatus.READY_FOR_DELIVERY ?? 0, 'Pendientes de salida'], ['Cerradas hoy', overview.today.closed, 'Salidas registradas'], ['Facturado del mes USD', money(overview.month.billedUsd), 'Facturas emitidas'], ['Facturado del mes CUP', money(overview.month.billedCup), 'Facturas emitidas'], ['Cobro pendiente CUP', money(overview.receivables.pendingCup), 'Cuentas por cobrar'],
  ] : [];

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-medium text-blue-700">Centro de control</p><h2 className="text-3xl font-bold tracking-tight">Dashboard ejecutivo</h2><p className="mt-1 text-sm text-slate-500">Operación diaria y acumulado del mes en una sola vista.</p></div><div className="flex gap-2"><Link className="rounded-lg border bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50" to="/work-orders">Ver órdenes</Link><Link className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700" to="/reports">Abrir reportes</Link></div></header>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{(cards.length ? cards : [['OT abiertas', '--', 'Cargando'], ['Recibidas hoy', '--', 'Cargando'], ['En reparación', '--', 'Cargando'], ['Listas para entrega', '--', 'Cargando']]).map(([label, value, hint]) => <article key={label} className="rounded-xl border bg-white p-4 shadow-sm"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p><p className="mt-1 text-xs text-slate-500">{hint}</p></article>)}</div>
      {overview && <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]"><article className="rounded-xl border bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><div><h3 className="font-semibold">Flujo operativo</h3><p className="text-sm text-slate-500">Distribución actual de las órdenes.</p></div><Link className="text-sm font-medium text-blue-700 hover:underline" to="/analytics">Detalle</Link></div><div className="mt-4 grid gap-3 sm:grid-cols-2">{Object.entries(overview.workOrders.byStatus).filter(([status]) => status !== 'CANCELED').sort(([, a], [, b]) => b - a).map(([status, count]) => <div key={status} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"><span className="text-sm">{statusLabels[status] ?? status}</span><strong>{count}</strong></div>)}</div></article><article className="rounded-xl border bg-white p-5 shadow-sm"><h3 className="font-semibold">Resumen del período</h3><dl className="mt-4 space-y-3 text-sm"><div className="flex justify-between gap-3"><dt className="text-slate-500">OT recibidas en el mes</dt><dd className="font-semibold">{overview.month.received}</dd></div><div className="flex justify-between gap-3"><dt className="text-slate-500">OT cerradas en el mes</dt><dd className="font-semibold">{overview.month.closed}</dd></div><div className="flex justify-between gap-3"><dt className="text-slate-500">Facturas del mes</dt><dd className="font-semibold">{overview.month.invoiceCount}</dd></div><div className="flex justify-between gap-3"><dt className="text-slate-500">Facturación USD / CUP</dt><dd className="text-right font-semibold">{money(overview.month.billedUsd)} / {money(overview.month.billedCup)}</dd></div><div className="flex justify-between gap-3"><dt className="text-slate-500">Actividad últimos 30 días</dt><dd className="font-semibold">{overview.last30Days.received}</dd></div></dl></article></div>}
    </section>
  );
}
