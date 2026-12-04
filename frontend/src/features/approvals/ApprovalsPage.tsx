import { FormEvent, useEffect, useState } from 'react';
import { http } from '../../shared/api/http';

interface Flow { id: string; flowCode: string; flowName: string; targetEntity: string; levels: Array<{ levelOrder: number; roleCode: string }> }
interface ApprovalRequest { id: string; targetEntity: string; targetId: string; status: string; currentLevel: number; requestedBy: string; createdAt: string; approvalFlow: { flowCode: string; flowName: string }; decisions: Array<{ levelOrder: number; decision: string; decidedBy: string }> }

export function ApprovalsPage() {
  const [flows, setFlows] = useState<Flow[]>([]);
  const [requests, setRequests] = useState<ApprovalRequest[]>([]);
  const [form, setForm] = useState({ flowCode: '', targetEntity: 'WORK_ORDER', targetId: '', requestNote: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function reload() {
    const [flowResponse, requestResponse] = await Promise.all([http.get<Flow[]>('/approvals/flows'), http.get<ApprovalRequest[]>('/approvals/requests')]);
    setFlows(flowResponse.data); setRequests(requestResponse.data);
    if (!form.flowCode && flowResponse.data[0]) setForm((current) => ({ ...current, flowCode: flowResponse.data[0].flowCode, targetEntity: flowResponse.data[0].targetEntity }));
  }
  useEffect(() => { reload().catch(() => setError('No se pudieron cargar los flujos de aprobación.')); }, []);

  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setMessage('');
    try { await http.post('/approvals/requests', form); setForm({ ...form, targetId: '', requestNote: '' }); setMessage('Solicitud creada.'); await reload(); }
    catch { setError('No se pudo crear la solicitud.'); }
  }

  async function decide(id: string, decision: 'APPROVED' | 'REJECTED') {
    setError(''); setMessage('');
    try { await http.post(`/approvals/requests/${id}/decision`, { decision }); setMessage(decision === 'APPROVED' ? 'Nivel aprobado.' : 'Solicitud rechazada.'); await reload(); }
    catch { setError('No se pudo registrar la decisión.'); }
  }

  return <div className="space-y-4"><div><h2 className="text-2xl font-bold">Aprobaciones</h2><p className="text-sm text-slate-500">Flujos multinivel con decisión y trazabilidad por usuario.</p></div>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}{message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
    <form onSubmit={submit} aria-labelledby="new-approval-heading" className="grid gap-3 rounded-xl border bg-white p-4 md:grid-cols-4"><h3 id="new-approval-heading" className="md:col-span-4 font-semibold">Nueva solicitud</h3><label className="text-sm">Flujo<select name="flowCode" required value={form.flowCode} onChange={(event) => { const flow = flows.find((item) => item.flowCode === event.target.value); setForm({ ...form, flowCode: event.target.value, targetEntity: flow?.targetEntity || form.targetEntity }); }} className="mt-1 w-full rounded-lg border px-3 py-2">{flows.map((flow) => <option key={flow.id} value={flow.flowCode}>{flow.flowName}</option>)}</select></label><label className="text-sm">Entidad<input name="targetEntity" required value={form.targetEntity} onChange={(event) => setForm({ ...form, targetEntity: event.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2" /></label><label className="text-sm">Identificador<input name="targetId" required value={form.targetId} onChange={(event) => setForm({ ...form, targetId: event.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2" /></label><label className="text-sm">Observación<input name="requestNote" value={form.requestNote} onChange={(event) => setForm({ ...form, requestNote: event.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2" /></label><button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 text-white md:col-span-4">Crear solicitud</button></form>
    <div className="overflow-auto rounded-xl border bg-white" tabIndex={0} role="region" aria-label="Solicitudes de aprobación"><table className="w-full min-w-[850px] text-left text-sm"><caption className="sr-only">Solicitudes de aprobación</caption><thead className="bg-slate-50"><tr><th scope="col" className="p-3">Flujo</th><th scope="col" className="p-3">Objetivo</th><th scope="col" className="p-3">Estado</th><th scope="col" className="p-3">Nivel</th><th scope="col" className="p-3">Solicitó</th><th scope="col" className="p-3">Acciones</th></tr></thead><tbody>{requests.map((item) => <tr key={item.id} className="border-t"><td className="p-3">{item.approvalFlow.flowName}</td><td className="p-3">{item.targetEntity} · {item.targetId}</td><td className="p-3">{item.status}</td><td className="p-3">{item.currentLevel}</td><td className="p-3">{item.requestedBy}</td><td className="p-3">{item.status === 'PENDING' && <span className="flex gap-2"><button type="button" onClick={() => void decide(item.id, 'APPROVED')} className="rounded bg-emerald-700 px-3 py-1 text-white">Aprobar</button><button type="button" onClick={() => void decide(item.id, 'REJECTED')} className="rounded bg-red-700 px-3 py-1 text-white">Rechazar</button></span>}</td></tr>)}</tbody></table>{!requests.length && <p className="p-5 text-sm text-slate-500">No hay solicitudes registradas.</p>}</div>
  </div>;
}
