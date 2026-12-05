import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { http } from '../../shared/api/http';
import { Icon } from '../../shared/ui/Icon';
import { Modal } from '../../shared/ui/Modal';

interface Warehouse { id: string; code: string | null; versatCode: string | null; tkcCode: string | null; name: string; _count: { stocks: number } }
interface Stock { stockOnHand: number | string; averageCostUsd: number | string; averageCostCup: number | string; warehouse: { id: string; code: string | null; name: string } }
interface InventoryItem { id: string; sku: string; tkcCode: string | null; versatCode: string | null; description: string; unitMeasure: string; averageCostUsd: number | string; averageCostCup: number | string; stocks: Stock[] }
interface CatalogData { warehouses: Warehouse[]; inventoryItems: InventoryItem[] }
interface Movement { id: string; type: string; quantity: number | string; unitCostUsd: number | string; unitCostCup: number | string; reference: string | null; notes: string | null; reason: string | null; createdAt: string; inventoryItem: { sku: string; description: string; unitMeasure: string }; warehouse: { code: string | null; name: string }; InventoryStock?: { stockOnHand: number | string } | null }
interface Transfer { id: string; transferNumber: string; quantity: number | string; createdAt: string; inventoryItem: { sku: string; description: string; unitMeasure: string }; fromWarehouse: { name: string }; toWarehouse: { name: string } }

const emptyData: CatalogData = { warehouses: [], inventoryItems: [] };
const fieldClass = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm';
const movementLabels: Record<string, string> = { INITIAL: 'Saldo inicial', IN: 'Entrada', OUT: 'Salida', ADJUSTMENT: 'Ajuste / conteo' };

export function InventoryPage() {
  const [data, setData] = useState<CatalogData>(emptyData);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [error, setError] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [itemFilter, setItemFilter] = useState('');
  const [movement, setMovement] = useState({ inventoryItemId: '', warehouseId: '', type: 'IN', quantity: '', unitCostUsd: '', unitCostCup: '', reference: '', reason: '', notes: '' });
  const [transfer, setTransfer] = useState({ inventoryItemId: '', fromWarehouseId: '', toWarehouseId: '', quantity: '', reference: '', notes: '' });

  async function reload() {
    const [catalogs, movementResponse, transferResponse] = await Promise.all([
      http.get<CatalogData>('/catalogs'),
      http.get<Movement[]>('/inventory/movements'),
      http.get<Transfer[]>('/inventory/transfers'),
    ]);
    setData(catalogs.data);
    setMovements(movementResponse.data);
    setTransfers(transferResponse.data);
  }

  useEffect(() => { reload().catch(() => setError('No se pudieron cargar los movimientos de inventario.')).finally(() => setLoading(false)); }, []);

  async function recordMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const quantity = Number(movement.quantity);
    const available = Number(selectedStock?.stockOnHand ?? 0);
    if (movement.type === 'OUT' && (!selectedStock || quantity > available)) {
      setError(`La salida no puede superar la existencia disponible (${available} ${selectedItem?.unitMeasure ?? 'unidades'}).`);
      return;
    }
    setSaving(true);
    setError('');
    try {
      await http.post('/catalogs/inventory-movements', {
        inventoryItemId: movement.inventoryItemId,
        warehouseId: movement.warehouseId,
        type: movement.type,
        quantity,
        unitCostUsd: movement.unitCostUsd ? Number(movement.unitCostUsd) : undefined,
        unitCostCup: movement.unitCostCup ? Number(movement.unitCostCup) : undefined,
        reference: movement.reference || undefined,
        reason: movement.type === 'ADJUSTMENT' ? movement.reason || undefined : undefined,
        notes: movement.notes || undefined,
      });
      setMovement((current) => ({ ...current, quantity: '', reference: '', reason: '', notes: '' }));
      await reload();
    } catch (requestError) {
      const responseMessage = (requestError as { response?: { data?: { message?: string | string[] } } }).response?.data?.message;
      setError(Array.isArray(responseMessage) ? responseMessage.join(', ') : responseMessage ?? 'No se pudo registrar el movimiento. Revisa las existencias y los datos.');
    } finally { setSaving(false); }
  }

  async function recordTransfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const quantity = Number(transfer.quantity);
    const available = Number(transferStock?.stockOnHand ?? 0);
    if (!transferStock || quantity > available) {
      setError(`La transferencia no puede superar la existencia disponible (${available} ${transferItem?.unitMeasure ?? 'unidades'}).`);
      return;
    }
    setSaving(true);
    setError('');
    try {
      await http.post('/inventory/transfers', { ...transfer, quantity });
      setTransfer({ inventoryItemId: '', fromWarehouseId: '', toWarehouseId: '', quantity: '', reference: '', notes: '' });
      setTransferOpen(false);
      await reload();
    } catch (requestError) {
      const responseMessage = (requestError as { response?: { data?: { message?: string | string[] } } }).response?.data?.message;
      setError(Array.isArray(responseMessage) ? responseMessage.join(', ') : responseMessage ?? 'No se pudo registrar la transferencia.');
    } finally { setSaving(false); }
  }

  const selectedItem = data.inventoryItems.find((item) => item.id === movement.inventoryItemId);
  const selectedStock = selectedItem?.stocks.find((stock) => stock.warehouse.id === movement.warehouseId);
  const transferItem = data.inventoryItems.find((item) => item.id === transfer.inventoryItemId);
  const transferStock = transferItem?.stocks.find((stock) => stock.warehouse.id === transfer.fromWarehouseId);
  const movementWarehouses = movement.type === 'OUT'
    ? (selectedItem ? data.warehouses.filter((warehouse) => selectedItem.stocks.some((stock) => stock.warehouse.id === warehouse.id && Number(stock.stockOnHand) > 0)) : [])
    : data.warehouses;
  const transferSourceWarehouses = transferItem
    ? data.warehouses.filter((warehouse) => transferItem.stocks.some((stock) => stock.warehouse.id === warehouse.id && Number(stock.stockOnHand) > 0))
    : [];
  const movementMax = movement.type === 'OUT' && selectedStock ? String(selectedStock.stockOnHand) : undefined;
  const transferMax = transferStock ? String(transferStock.stockOnHand) : undefined;
  function limitQuantity(value: string, maximum?: string) {
    if (!maximum || value === '') return value;
    const numericValue = Number(value);
    return Number.isFinite(numericValue) && numericValue > Number(maximum) ? maximum : value;
  }
  const visibleMovements = movements.filter((entry) => (!warehouseFilter || entry.warehouse.name === warehouseFilter) && (!itemFilter || entry.inventoryItem.sku === itemFilter));

  return <section className="space-y-6">
    <header className="page-heading"><div><p className="eyebrow">Inventario</p><h2>Movimientos de inventario</h2><p>Registra entradas, salidas, transferencias y ajustes; los consumos de OT se generan automáticamente.</p></div><div className="flex flex-wrap gap-2"><Link className="button-secondary" to="/inventory/reconciliation"><Icon name="check" size={17} />Conciliación</Link><button type="button" className="button-secondary" onClick={() => setTransferOpen(true)}><Icon name="refresh" size={17} />Transferir entre almacenes</button><Link className="button-secondary" to="/catalogs/inventory"><Icon name="database" size={17} />Gestionar catálogos</Link></div></header>
    {error && <p role="alert" className="alert-error">{error}</p>}
    <section className="panel"><div className="panel-heading"><div><h3 id="movement-form-title">Registrar movimiento</h3><p>Los ajustes reemplazan el saldo por el conteo físico y exigen una razón; las transferencias generan dos movimientos vinculados.</p></div><span className="status-pill status-pill-blue">Operación diaria</span></div><form aria-labelledby="movement-form-title" onSubmit={recordMovement} className="grid gap-4 md:grid-cols-2 lg:grid-cols-4"><label className="field-label" htmlFor="movement-item">Insumo / producto<select id="movement-item" name="inventoryItemId" required value={movement.inventoryItemId} onChange={(event) => setMovement({ ...movement, inventoryItemId: event.target.value, warehouseId: '', quantity: '' })} className={fieldClass}><option value="">Selecciona producto</option>{data.inventoryItems.map((item) => <option key={item.id} value={item.id}>{item.sku} · {item.description}</option>)}</select></label><label className="field-label" htmlFor="movement-warehouse">Almacén<select id="movement-warehouse" name="warehouseId" required value={movement.warehouseId} onChange={(event) => setMovement({ ...movement, warehouseId: event.target.value, quantity: '' })} className={fieldClass} disabled={movement.type === 'OUT' && !selectedItem}><option value="">{movement.type === 'OUT' ? (selectedItem ? (movementWarehouses.length ? 'Selecciona almacén con existencia' : 'Sin existencia disponible') : 'Selecciona primero el producto') : 'Selecciona almacén'}</option>{movementWarehouses.map((item) => <option key={item.id} value={item.id}>{item.code ? `${item.code} · ` : ''}{item.name}</option>)}</select>{movement.type === 'OUT' && selectedItem && !movementWarehouses.length && <span className="mt-1 block text-xs text-amber-700">Este producto no tiene existencia positiva en ningún almacén.</span>}</label><label className="field-label" htmlFor="movement-type">Tipo de movimiento<select id="movement-type" name="type" value={movement.type} onChange={(event) => setMovement({ ...movement, type: event.target.value, warehouseId: '', quantity: '' })} className={fieldClass}><option value="IN">Entrada / saldo inicial</option><option value="OUT">Salida manual</option><option value="ADJUSTMENT">Conteo físico / ajuste</option></select></label><label className="field-label" htmlFor="movement-quantity">{movement.type === 'ADJUSTMENT' ? 'Cantidad contada' : 'Cantidad'}<input id="movement-quantity" name="quantity" required type="number" min={movement.type === 'ADJUSTMENT' ? '0' : '0.001'} max={movementMax} step="0.001" value={movement.quantity} onChange={(event) => setMovement({ ...movement, quantity: limitQuantity(event.target.value, movementMax) })} className={fieldClass} />{movement.type === 'OUT' && selectedStock ? <span className="mt-1 block text-xs text-slate-500">Disponible: {selectedStock.stockOnHand} {selectedItem?.unitMeasure}. Máximo permitido: {selectedStock.stockOnHand}.</span> : selectedStock && <span className="mt-1 block text-xs text-slate-500">Existencia actual: {selectedStock.stockOnHand} {selectedItem?.unitMeasure}</span>}</label>{movement.type !== 'OUT' && <><label className="field-label" htmlFor="movement-cost-usd">Costo unitario USD<input id="movement-cost-usd" name="unitCostUsd" type="number" min="0" step="0.0001" value={movement.unitCostUsd} onChange={(event) => setMovement({ ...movement, unitCostUsd: event.target.value })} placeholder={String(selectedStock?.averageCostUsd ?? selectedItem?.averageCostUsd ?? 0)} className={fieldClass} /></label><label className="field-label" htmlFor="movement-cost-cup">Costo unitario CUP<input id="movement-cost-cup" name="unitCostCup" type="number" min="0" step="0.0001" value={movement.unitCostCup} onChange={(event) => setMovement({ ...movement, unitCostCup: event.target.value })} placeholder={String(selectedStock?.averageCostCup ?? selectedItem?.averageCostCup ?? 0)} className={fieldClass} /></label></>}{movement.type === 'ADJUSTMENT' && <label className="field-label" htmlFor="movement-reason">Razón del ajuste<input id="movement-reason" name="reason" required value={movement.reason} onChange={(event) => setMovement({ ...movement, reason: event.target.value })} className={fieldClass} placeholder="Conteo físico, merma, corrección…" /></label>}<label className="field-label" htmlFor="movement-reference">Referencia / documento<input id="movement-reference" name="reference" value={movement.reference} onChange={(event) => setMovement({ ...movement, reference: event.target.value })} className={fieldClass} placeholder="Factura, vale, acta…" /></label><label className="field-label" htmlFor="movement-notes">Nota<input id="movement-notes" name="notes" value={movement.notes} onChange={(event) => setMovement({ ...movement, notes: event.target.value })} className={fieldClass} /></label><button type="submit" disabled={saving || !data.warehouses.length || !data.inventoryItems.length || (movement.type === 'OUT' && !movementWarehouses.length)} className="button-primary lg:col-span-4 lg:justify-self-start">{saving ? 'Guardando…' : 'Registrar movimiento'}</button></form></section>
    <section className="panel"><div className="panel-heading"><div><h3>Historial de movimientos</h3><p>Los últimos 500 movimientos registrados, incluidos consumos vinculados a órdenes y transferencias.</p></div><div className="flex gap-2"><label className="sr-only" htmlFor="warehouse-filter">Filtrar por almacén</label><select id="warehouse-filter" value={warehouseFilter} onChange={(event) => setWarehouseFilter(event.target.value)} className="field-input"><option value="">Todos los almacenes</option>{data.warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.name}>{warehouse.name}</option>)}</select><label className="sr-only" htmlFor="item-filter">Filtrar por producto</label><select id="item-filter" value={itemFilter} onChange={(event) => setItemFilter(event.target.value)} className="field-input"><option value="">Todos los productos</option>{data.inventoryItems.map((item) => <option key={item.id} value={item.sku}>{item.sku}</option>)}</select></div></div><div className="table-region" role="region" aria-label="Historial de movimientos" tabIndex={0}><table><caption className="sr-only">Movimientos de inventario</caption><thead><tr><th scope="col">Fecha</th><th scope="col">Tipo</th><th scope="col">Producto</th><th scope="col">Almacén</th><th scope="col">Cantidad</th><th scope="col">Costo USD / CUP</th><th scope="col">Referencia</th><th scope="col">Saldo</th></tr></thead><tbody>{loading && <tr><td colSpan={8} className="empty-cell">Cargando movimientos…</td></tr>}{!loading && visibleMovements.map((entry) => <tr key={entry.id}><td>{new Date(entry.createdAt).toLocaleString('es-CU')}</td><td><span className={`status-pill ${entry.type === 'IN' ? 'status-pill-green' : entry.type === 'OUT' ? 'status-pill-blue' : 'status-pill-amber'}`}>{entry.reason === 'TRANSFERENCIA' ? 'Transferencia' : movementLabels[entry.type] ?? entry.type}</span></td><td><strong>{entry.inventoryItem.sku}</strong><br /><span className="text-xs text-slate-500">{entry.inventoryItem.description}</span></td><td>{entry.warehouse.code ? `${entry.warehouse.code} · ` : ''}{entry.warehouse.name}</td><td>{entry.quantity} {entry.inventoryItem.unitMeasure}</td><td>{Number(entry.unitCostUsd).toFixed(4)} / {Number(entry.unitCostCup).toFixed(4)}</td><td>{entry.reference ?? '—'}</td><td>{entry.InventoryStock?.stockOnHand ?? '—'}</td></tr>)}{!loading && visibleMovements.length === 0 && <tr><td colSpan={8} className="empty-cell">No hay movimientos para los filtros seleccionados.</td></tr>}</tbody></table></div></section>
    <section className="panel"><div className="panel-heading"><div><h3>Transferencias recientes</h3><p>Cada transferencia queda registrada como salida y entrada vinculadas.</p></div><span className="status-pill status-pill-blue">{transfers.length} transferencias</span></div><div className="table-region" role="region" aria-label="Transferencias recientes" tabIndex={0}><table><caption className="sr-only">Transferencias de inventario</caption><thead><tr><th scope="col">Documento</th><th scope="col">Producto</th><th scope="col">Origen</th><th scope="col">Destino</th><th scope="col">Cantidad</th><th scope="col">Fecha</th></tr></thead><tbody>{transfers.map((entry) => <tr key={entry.id}><td className="font-medium">{entry.transferNumber}</td><td>{entry.inventoryItem.sku} · {entry.inventoryItem.description}</td><td>{entry.fromWarehouse.name}</td><td>{entry.toWarehouse.name}</td><td>{entry.quantity} {entry.inventoryItem.unitMeasure}</td><td>{new Date(entry.createdAt).toLocaleString('es-CU')}</td></tr>)}{!transfers.length && <tr><td colSpan={6} className="empty-cell">Todavía no hay transferencias registradas.</td></tr>}</tbody></table></div></section>
    <Modal open={transferOpen} title="Transferir entre almacenes" description="La operación crea una salida en origen y una entrada vinculada en destino." onClose={() => setTransferOpen(false)}><form id="inventory-transfer-form" onSubmit={recordTransfer} className="space-y-4"><fieldset><legend className="sr-only">Datos de transferencia</legend><label className="field-label" htmlFor="transfer-item">Insumo / producto<select id="transfer-item" name="inventoryItemId" required value={transfer.inventoryItemId} onChange={(event) => setTransfer({ ...transfer, inventoryItemId: event.target.value, fromWarehouseId: '', quantity: '' })} className={fieldClass}><option value="">Selecciona producto</option>{data.inventoryItems.map((item) => <option key={item.id} value={item.id}>{item.sku} · {item.description}</option>)}</select></label><div className="grid gap-4 sm:grid-cols-2"><label className="field-label" htmlFor="transfer-from">Almacén origen<select id="transfer-from" name="fromWarehouseId" required value={transfer.fromWarehouseId} onChange={(event) => setTransfer({ ...transfer, fromWarehouseId: event.target.value, quantity: '' })} className={fieldClass} disabled={!transferItem}><option value="">{transferItem ? (transferSourceWarehouses.length ? 'Selecciona origen con existencia' : 'Sin existencia disponible') : 'Selecciona primero el producto'}</option>{transferSourceWarehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select>{transferStock && <span className="mt-1 block text-xs text-slate-500">Disponible: {transferStock.stockOnHand} {transferItem?.unitMeasure}. Máximo permitido: {transferStock.stockOnHand}.</span>}{transferItem && !transferSourceWarehouses.length && <span className="mt-1 block text-xs text-amber-700">Este producto no tiene existencia para transferir.</span>}</label><label className="field-label" htmlFor="transfer-to">Almacén destino<select id="transfer-to" name="toWarehouseId" required value={transfer.toWarehouseId} onChange={(event) => setTransfer({ ...transfer, toWarehouseId: event.target.value })} className={fieldClass}><option value="">Selecciona destino</option>{data.warehouses.filter((warehouse) => warehouse.id !== transfer.fromWarehouseId).map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select></label></div><label className="field-label" htmlFor="transfer-quantity">Cantidad<input id="transfer-quantity" name="quantity" required type="number" min="0.001" max={transferMax} step="0.001" value={transfer.quantity} onChange={(event) => setTransfer({ ...transfer, quantity: limitQuantity(event.target.value, transferMax) })} className={fieldClass} /></label><label className="field-label" htmlFor="transfer-reference">Referencia / documento<input id="transfer-reference" name="reference" value={transfer.reference} onChange={(event) => setTransfer({ ...transfer, reference: event.target.value })} className={fieldClass} /></label><label className="field-label" htmlFor="transfer-notes">Nota<input id="transfer-notes" name="notes" value={transfer.notes} onChange={(event) => setTransfer({ ...transfer, notes: event.target.value })} className={fieldClass} /></label></fieldset></form><div className="modal-actions"><button type="button" className="button-secondary" onClick={() => setTransferOpen(false)}>Cancelar</button><button type="submit" form="inventory-transfer-form" disabled={saving || !transferSourceWarehouses.length} className="button-primary">{saving ? 'Guardando…' : 'Confirmar transferencia'}</button></div></Modal>
  </section>;
}
