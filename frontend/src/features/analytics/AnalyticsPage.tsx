import { useEffect, useState } from 'react';
import { http } from '../../shared/api/http';

interface Overview {
  workOrders: { open: number; closed: number; canceled: number; byStatus: Record<string, number> };
  last30Days: { received: number };
  costs: { totalUsd: number; totalCup: number; billedUsd: number; billedCup: number };
  invoicing: { invoiceCount: number; totalUsd: number; totalCup: number };
}

export function AnalyticsPage() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    http.get<Overview>('/analytics/overview').then((response) => setOverview(response.data)).catch(() => setError('No se pudieron cargar los indicadores.'));
  }, []);

  const cards = overview ? [
    ['OT abiertas', overview.workOrders.open],
    ['OT cerradas', overview.workOrders.closed],
    ['Costo USD', overview.costs.totalUsd.toFixed(2)],
    ['Costo CUP', overview.costs.totalCup.toFixed(2)],
  ] : [];

  return (
    <div className="space-y-4">
      <div><h2 className="text-2xl font-bold">Indicadores gerenciales</h2><p className="text-sm text-slate-500">Resumen operativo y financiero del taller.</p></div>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        {(cards.length ? cards : [['OT abiertas', '--'], ['OT cerradas', '--'], ['Costo USD', '--'], ['Costo CUP', '--']]).map(([label, value]) => (
          <article key={label} className="rounded-xl border bg-white p-4"><p className="text-sm text-slate-500">{label}</p><p className="text-2xl font-semibold">{value}</p></article>
        ))}
      </div>
      {overview && <div className="grid gap-4 md:grid-cols-2"><article className="rounded-xl border bg-white p-4"><h3 className="font-semibold">Actividad</h3><p className="mt-2 text-slate-600">{overview.last30Days.received} órdenes creadas en los últimos 30 días.</p><p className="mt-1 text-slate-600">{overview.workOrders.canceled} canceladas.</p></article><article className="rounded-xl border bg-white p-4"><h3 className="font-semibold">Facturación</h3><p className="mt-2 text-slate-600">{overview.invoicing.invoiceCount} facturas emitidas.</p><p className="mt-1 text-slate-600">USD {overview.invoicing.totalUsd.toFixed(2)} · CUP {overview.invoicing.totalCup.toFixed(2)}</p></article></div>}
    </div>
  );
}
