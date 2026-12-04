import { FormEvent, useEffect, useState } from 'react';
import { http } from '../../shared/api/http';

interface Client { id: string; name: string }

export function PortalAdminPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [form, setForm] = useState({ clientId: '', email: '', password: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { http.get<{ clients: Client[] }>('/catalogs').then((response) => { setClients(response.data.clients); if (response.data.clients[0]) setForm((current) => ({ ...current, clientId: response.data.clients[0].id })); }).catch(() => setError('No se pudieron cargar los clientes.')); }, []);

  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setMessage('');
    try { await http.post('/external-portal/users', form); setMessage(`Usuario ${form.email} creado. Puede entrar en /portal.`); setForm({ ...form, email: '', password: '' }); }
    catch { setError('No se pudo crear el usuario del portal. Verifica el correo y la contraseña.'); }
  }

  return <div className="space-y-4"><div><h2 className="text-2xl font-bold">Usuarios del portal externo</h2><p className="text-sm text-slate-500">Crea accesos limitados al cliente seleccionado. El portal de clientes está disponible en <code>/portal</code>.</p></div>{error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}{message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}<form onSubmit={submit} aria-labelledby="portal-user-heading" className="max-w-xl space-y-3 rounded-xl border bg-white p-4"><h3 id="portal-user-heading" className="font-semibold">Nuevo acceso</h3><label className="block text-sm">Cliente<select name="clientId" required value={form.clientId} onChange={(event) => setForm({ ...form, clientId: event.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2">{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label><label className="block text-sm">Correo<input name="email" type="email" autoComplete="username" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2" /></label><label className="block text-sm">Contraseña<input name="password" type="password" autoComplete="new-password" minLength={8} required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2" /></label><button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 text-white">Crear acceso</button></form></div>;
}
