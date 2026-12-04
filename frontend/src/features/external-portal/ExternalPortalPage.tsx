import { FormEvent, useState } from 'react';
import { http } from '../../shared/api/http';

interface PortalStatus { folio: string; status: string; receivedAt: string; deliveredAt: string | null; requestedActivity: string; vehicle: { plate: string; brand: string; model: string }; establishment: { name: string }; statusHistory: Array<{ toStatus: string; changedAt: string }> }

export function ExternalPortalPage() {
  const [credentials, setCredentials] = useState({ email: '', password: '' });
  const [token, setToken] = useState('');
  const [folio, setFolio] = useState('');
  const [status, setStatus] = useState<PortalStatus | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function login(event: FormEvent) { event.preventDefault(); setError(''); setMessage(''); try { const response = await http.post<{ accessToken: string }>('/external-portal/login', credentials); setToken(response.data.accessToken); setMessage('Sesión de portal iniciada.'); } catch { setError('Credenciales de portal inválidas.'); } }
  async function search(event: FormEvent) { event.preventDefault(); setError(''); try { const response = await http.get<PortalStatus>(`/external-portal/work-orders/${encodeURIComponent(folio.trim())}`, { headers: { Authorization: `Bearer ${token}` } }); setStatus(response.data); } catch { setError('No se pudo consultar la orden.'); } }

  return <div className="space-y-4"><div><h2 className="text-2xl font-bold">Portal externo</h2><p className="text-sm text-slate-500">Consulta limitada a las órdenes del cliente autenticado.</p></div>{error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}{message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}
    {!token ? <form onSubmit={login} aria-labelledby="portal-login-heading" className="max-w-lg space-y-3 rounded-xl border bg-white p-4"><h3 id="portal-login-heading" className="font-semibold">Acceso del cliente</h3><label className="block text-sm">Correo<input id="portal-email" name="email" type="email" autoComplete="username" required value={credentials.email} onChange={(event) => setCredentials({ ...credentials, email: event.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2" /></label><label className="block text-sm">Contraseña<input id="portal-password" name="password" type="password" autoComplete="current-password" required value={credentials.password} onChange={(event) => setCredentials({ ...credentials, password: event.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2" /></label><button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 text-white">Entrar</button></form> : <><form onSubmit={search} aria-labelledby="portal-search-heading" className="flex max-w-lg gap-3 rounded-xl border bg-white p-4"><label id="portal-search-heading" className="flex-1 text-sm">Folio de OT<input name="folio" required value={folio} onChange={(event) => setFolio(event.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2" /></label><button type="submit" className="self-end rounded-lg bg-slate-900 px-4 py-2 text-white">Consultar</button></form>{status && <article className="rounded-xl border bg-white p-5"><h3 className="text-lg font-semibold">{status.folio} · {status.status}</h3><p className="mt-2 text-slate-600">{status.vehicle.plate} · {status.vehicle.brand} {status.vehicle.model}</p><p className="text-slate-600">Taller: {status.establishment.name}</p><p className="text-slate-600">Actividad: {status.requestedActivity}</p><h4 className="mt-4 font-semibold">Historial</h4><ol className="mt-2 space-y-1">{status.statusHistory.map((item) => <li key={`${item.toStatus}-${item.changedAt}`} className="text-sm text-slate-600">{new Date(item.changedAt).toLocaleString()} · {item.toStatus}</li>)}</ol></article>}</>}
  </div>;
}
