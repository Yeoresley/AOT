import { FormEvent, useEffect, useState } from 'react';
import { http } from '../../shared/api/http';

interface PurchaseOrder { id: string; poNumber: string; supplierName: string; status: string; orderDate: string; currency: string; totalAmount: number | string; }

export function PurchasingPage() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [form, setForm] = useState({ supplierName: '', orderDate: new Date().toISOString().slice(0, 10), currency: 'CUP', totalAmount: '' });
  const [error, setError] = useState('');

  async function reload() { setOrders((await http.get<PurchaseOrder[]>('/purchasing/purchase-orders')).data); }
  useEffect(() => { reload().catch(() => setError('No se pudieron cargar las órdenes de compra.')); }, []);

  async function submit(event: FormEvent) {
    event.preventDefault(); setError('');
    try { await http.post('/purchasing/purchase-orders', { ...form, totalAmount: Number(form.totalAmount) }); setForm({ ...form, supplierName: '', totalAmount: '' }); await reload(); }
    catch { setError('No se pudo registrar la orden de compra.'); }
  }

  return <div className="space-y-4"><div><h2 className="text-2xl font-bold">Órdenes de compra</h2><p className="text-sm text-slate-500">Registro básico de abastecimiento y trazabilidad monetaria.</p></div>
    {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <form onSubmit={submit} className="grid gap-3 rounded-xl border bg-white p-4 md:grid-cols-5"><input required placeholder="Proveedor" value={form.supplierName} onChange={(e) => setForm({ ...form, supplierName: e.target.value })} className="rounded-lg border px-3 py-2" /><input required type="date" value={form.orderDate} onChange={(e) => setForm({ ...form, orderDate: e.target.value })} className="rounded-lg border px-3 py-2" /><select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className="rounded-lg border px-3 py-2"><option value="CUP">CUP</option><option value="USD">USD</option></select><input required min="0" step="0.0001" type="number" placeholder="Importe" value={form.totalAmount} onChange={(e) => setForm({ ...form, totalAmount: e.target.value })} className="rounded-lg border px-3 py-2" /><button className="rounded-lg bg-slate-900 px-4 py-2 text-white">Registrar OC</button></form>
    <div className="overflow-auto rounded-xl border bg-white"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr><th className="p-3">OC</th><th className="p-3">Proveedor</th><th className="p-3">Fecha</th><th className="p-3">Moneda</th><th className="p-3">Importe</th><th className="p-3">Estado</th></tr></thead><tbody>{orders.map((order) => <tr key={order.id} className="border-t"><td className="p-3">{order.poNumber}</td><td className="p-3">{order.supplierName}</td><td className="p-3">{new Date(order.orderDate).toLocaleDateString()}</td><td className="p-3">{order.currency}</td><td className="p-3">{Number(order.totalAmount).toFixed(2)}</td><td className="p-3">{order.status}</td></tr>)}</tbody></table>{!orders.length && <p className="p-5 text-sm text-slate-500">No hay órdenes de compra.</p>}</div>
  </div>;
}
