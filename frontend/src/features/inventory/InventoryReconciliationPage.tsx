import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { http } from '../../shared/api/http';
import { Icon } from '../../shared/ui/Icon';

type SourceSystem = 'TKC' | 'VERSAT';
interface ImportLine { aotCode: string; tkcCode: string; versatCode: string; warehouseCode: string; externalCode: string; externalQuantity: string }
interface Reconciliation { id: string; sourceSystem: SourceSystem; periodFrom: string; periodTo: string; status: string; lineCount: number; mismatchLines: number; differenceUnits: number | string; createdAt: string }

const emptyLine: ImportLine = { aotCode: '', tkcCode: '', versatCode: '', warehouseCode: '', externalCode: '', externalQuantity: '' };
const normalize = (value: string) => value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_');
const today = new Date().toISOString().slice(0, 10);

export function InventoryReconciliationPage() {
  const [sourceSystem, setSourceSystem] = useState<SourceSystem>('VERSAT');
  const [periodFrom, setPeriodFrom] = useState(today);
  const [periodTo, setPeriodTo] = useState(today);
  const [lines, setLines] = useState<ImportLine[]>([]);
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [history, setHistory] = useState<Reconciliation[]>([]);

  async function loadHistory() { setHistory((await http.get<Reconciliation[]>('/inventory/reconciliations')).data); }
  useEffect(() => { loadHistory().catch(() => setError('No se pudo cargar el historial de conciliaciones.')); }, []);

  function parseCsv(text: string) {
    const records = text.split(/\r?\n/).map((row) => row.trim()).filter(Boolean).map((row) => row.split(/[;,]/).map((cell) => cell.trim().replace(/^"|"$/g, '')));
    if (records.length < 2) throw new Error('El archivo debe tener encabezado y al menos una línea.');
    const headers = records[0].map(normalize);
    const find = (names: string[]) => names.map((name) => headers.indexOf(name)).find((index) => index >= 0) ?? -1;
    const indices = { aotCode: find(['codigo_aot', 'sku', 'codigo']), tkcCode: find(['codigo_tkc', 'tkc']), versatCode: find(['codigo_versat', 'versat']), warehouseCode: find(['almacen', 'codigo_almacen', 'warehouse']), externalQuantity: find(['existencia', 'cantidad', 'saldo', 'stock']) };
    if (indices.externalQuantity < 0 || indices.warehouseCode < 0 || (indices.aotCode < 0 && indices.tkcCode < 0 && indices.versatCode < 0)) throw new Error('Faltan columnas. Use codigo_aot, codigo_tkc o codigo_versat; almacen; existencia.');
    const parsed = records.slice(1).map((row) => ({ aotCode: indices.aotCode >= 0 ? row[indices.aotCode] ?? '' : '', tkcCode: indices.tkcCode >= 0 ? row[indices.tkcCode] ?? '' : '', versatCode: indices.versatCode >= 0 ? row[indices.versatCode] ?? '' : '', warehouseCode: row[indices.warehouseCode] ?? '', externalCode: sourceSystem === 'TKC' ? (indices.tkcCode >= 0 ? row[indices.tkcCode] ?? '' : '') : (indices.versatCode >= 0 ? row[indices.versatCode] ?? '' : ''), externalQuantity: row[indices.externalQuantity] ?? '' })).filter((row) => row.warehouseCode || row.aotCode || row.tkcCode || row.versatCode);
    if (parsed.some((row) => !row.externalQuantity || Number.isNaN(Number(row.externalQuantity)))) throw new Error('Todas las líneas deben tener una existencia numérica.');
    setLines(parsed);
  }

  function handleFile(event: ChangeEvent<HTMLInputElement>) { const file = event.target.files?.[0]; if (!file) return; setFileName(file.name); setError(''); const reader = new FileReader(); reader.onload = () => { try { parseCsv(String(reader.result ?? '')); } catch (reason) { setLines([]); setError(reason instanceof Error ? reason.message : 'No se pudo leer el archivo.'); } }; reader.readAsText(file, 'UTF-8'); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoading(true); setError(''); setMessage('');
    try { await http.post('/inventory/reconciliations', { sourceSystem, periodFrom, periodTo, lines: lines.map((line) => ({ aotCode: line.aotCode || undefined, tkcCode: line.tkcCode || undefined, versatCode: line.versatCode || undefined, warehouseCode: line.warehouseCode, externalCode: line.externalCode || undefined, externalQuantity: Number(line.externalQuantity) })) }); setMessage('Conciliación guardada. Las existencias no fueron modificadas.'); setLines([]); setFileName(''); await loadHistory(); } catch (requestError) { const responseMessage = (requestError as { response?: { data?: { message?: string | string[] } } }).response?.data?.message; setError(Array.isArray(responseMessage) ? responseMessage.join(', ') : responseMessage ?? 'No se pudo guardar la conciliación.'); } finally { setLoading(false); }
  }

  return <section className="space-y-6"><header className="page-heading"><div><p className="eyebrow">Inventario · Control</p><h2>Conciliación TKC / Versat</h2><p>Importa un saldo externo y compara contra AOT sin alterar las existencias.</p></div><Link className="button-secondary" to="/inventory"><Icon name="boxes" size={17} />Volver a movimientos</Link></header>{error && <p role="alert" className="alert-error">{error}</p>}{message && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}<section className="panel"><div className="panel-heading"><div><h3 id="reconciliation-form-title">Nueva conciliación</h3><p>Archivo CSV UTF-8. Encabezados admitidos: codigo_aot, codigo_tkc, codigo_versat, almacen, existencia.</p></div><span className="status-pill status-pill-blue">Solo lectura externa</span></div><form aria-labelledby="reconciliation-form-title" onSubmit={submit} className="grid gap-4 md:grid-cols-4"><label className="field-label" htmlFor="reconciliation-source">Sistema externo<select id="reconciliation-source" name="sourceSystem" value={sourceSystem} onChange={(event) => setSourceSystem(event.target.value as SourceSystem)} className="field-input"><option value="VERSAT">Versat</option><option value="TKC">TKC</option></select></label><label className="field-label" htmlFor="reconciliation-from">Desde<input id="reconciliation-from" name="periodFrom" required type="date" value={periodFrom} onChange={(event) => setPeriodFrom(event.target.value)} className="field-input" /></label><label className="field-label" htmlFor="reconciliation-to">Hasta<input id="reconciliation-to" name="periodTo" required type="date" value={periodTo} onChange={(event) => setPeriodTo(event.target.value)} className="field-input" /></label><label className="field-label" htmlFor="reconciliation-file">Archivo CSV<input id="reconciliation-file" name="file" required={!lines.length} type="file" accept=".csv,text/csv" onChange={handleFile} className="field-input" />{fileName && <span className="mt-1 block text-xs text-slate-500">{fileName}</span>}</label><div className="flex flex-wrap items-center gap-3 md:col-span-4"><button type="submit" disabled={loading || !lines.length} className="button-primary">{loading ? 'Comparando…' : 'Guardar conciliación'}</button>{lines.length > 0 && <span className="text-sm text-slate-600">{lines.length} líneas listas para comparar.</span>}</div></form></section><section className="panel"><div className="panel-heading"><div><h3>Vista previa</h3><p>Verifica los códigos y saldos antes de guardar.</p></div></div><div className="table-region" role="region" aria-label="Vista previa de conciliación" tabIndex={0}><table><caption className="sr-only">Líneas importadas para conciliación</caption><thead><tr><th scope="col">AOT</th><th scope="col">TKC</th><th scope="col">Versat</th><th scope="col">Almacén</th><th scope="col">Existencia externa</th></tr></thead><tbody>{lines.map((line, index) => <tr key={`${line.aotCode}-${line.warehouseCode}-${index}`}><td>{line.aotCode || '—'}</td><td>{line.tkcCode || '—'}</td><td>{line.versatCode || '—'}</td><td>{line.warehouseCode}</td><td>{line.externalQuantity}</td></tr>)}{!lines.length && <tr><td colSpan={5} className="empty-cell">Selecciona un CSV para revisar sus líneas.</td></tr>}</tbody></table></div></section><section className="panel"><div className="panel-heading"><div><h3>Historial</h3><p>Las diferencias quedan conservadas para análisis y ajustes autorizados.</p></div></div><div className="table-region" role="region" aria-label="Historial de conciliaciones" tabIndex={0}><table><caption className="sr-only">Historial de conciliaciones de inventario</caption><thead><tr><th scope="col">Sistema</th><th scope="col">Período</th><th scope="col">Líneas</th><th scope="col">Diferencias</th><th scope="col">Diferencia total</th><th scope="col">Creada</th></tr></thead><tbody>{history.map((row) => <tr key={row.id}><td>{row.sourceSystem}</td><td>{row.periodFrom.slice(0, 10)} — {row.periodTo.slice(0, 10)}</td><td>{row.lineCount}</td><td>{row.mismatchLines}</td><td>{Number(row.differenceUnits).toFixed(3)}</td><td>{new Date(row.createdAt).toLocaleString('es-CU')}</td></tr>)}{!history.length && <tr><td colSpan={6} className="empty-cell">No hay conciliaciones guardadas.</td></tr>}</tbody></table></div></section></section>;
}
