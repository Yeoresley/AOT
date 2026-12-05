const assert = require('node:assert/strict');

const baseUrl = process.env.AOT_E2E_BASE_URL || 'http://127.0.0.1:3000/api/v1';

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { 'content-type': 'application/json', ...(options.headers || {}) },
  });
  const text = await response.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { status: response.status, body };
}

function expectStatus(result, expected, label) {
  assert.equal(result.status, expected, `${label}: esperado ${expected}, recibido ${result.status}`);
}

async function main() {
  const login = await request('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: 'Admin#2026' }) });
  expectStatus(login, 201, 'login interno');
  assert.ok(login.body.accessToken, 'login interno no devolvió accessToken');
  const auth = { Authorization: `Bearer ${login.body.accessToken}` };

  const health = await request('/inventory/health');
  expectStatus(health, 200, 'health inventario');
  const analytics = await request('/analytics/overview', { headers: auth });
  expectStatus(analytics, 200, 'dashboard analítico');
  assert.equal(typeof analytics.body.workOrders.open, 'number');

  const catalogs = await request('/catalogs', { headers: auth });
  expectStatus(catalogs, 200, 'catálogos');
  assert.ok(Array.isArray(catalogs.body.exchangeRates), 'faltan tasas BCC/TCT');

  const suffix = Date.now().toString();
  const sourceWarehouse = await request('/catalogs/warehouses', { method: 'POST', headers: auth, body: JSON.stringify({ name: `E2E origen ${suffix}`, code: `E2E-A-${suffix}`, versatCode: `E2E-V-A-${suffix}`, tkcCode: `E2E-T-A-${suffix}` }) });
  expectStatus(sourceWarehouse, 201, 'crear almacén origen');
  const targetWarehouse = await request('/catalogs/warehouses', { method: 'POST', headers: auth, body: JSON.stringify({ name: `E2E destino ${suffix}`, code: `E2E-B-${suffix}`, versatCode: `E2E-V-B-${suffix}`, tkcCode: `E2E-T-B-${suffix}` }) });
  expectStatus(targetWarehouse, 201, 'crear almacén destino');
  const inventoryItem = await request('/catalogs/inventory-items', { method: 'POST', headers: auth, body: JSON.stringify({ sku: `E2E-SKU-${suffix}`, versatCode: `E2E-V-${suffix}`, tkcCode: `E2E-T-${suffix}`, description: 'Insumo E2E', unitMeasure: 'unidad', averageCostUsd: 10, averageCostCup: 250 }) });
  expectStatus(inventoryItem, 201, 'crear insumo con equivalencias');
  const stockEntry = await request('/catalogs/inventory-movements', { method: 'POST', headers: auth, body: JSON.stringify({ inventoryItemId: inventoryItem.body.id, warehouseId: sourceWarehouse.body.id, type: 'IN', quantity: 10, unitCostUsd: 10, unitCostCup: 250, reference: `E2E-IN-${suffix}` }) });
  expectStatus(stockEntry, 201, 'registrar entrada');
  const supplier = await request('/purchasing/suppliers', { method: 'POST', headers: auth, body: JSON.stringify({ name: `Proveedor E2E ${suffix}`, code: `E2E-P-${suffix}`, supplierType: 'INSUMOS' }) });
  expectStatus(supplier, 201, 'crear proveedor de compras');
  const purchaseOrder = await request('/purchasing/purchase-orders', { method: 'POST', headers: auth, body: JSON.stringify({ supplierId: supplier.body.id, supplierName: supplier.body.name, orderDate: '2026-12-04', currency: 'USD', totalAmount: 24 }) });
  expectStatus(purchaseOrder, 201, 'crear OC');
  const purchaseLine = await request(`/purchasing/purchase-orders/${purchaseOrder.body.id}/lines`, { method: 'POST', headers: auth, body: JSON.stringify({ lineType: 'INVENTORY', inventoryItemId: inventoryItem.body.id, description: 'Insumo E2E', quantity: 2, unitMeasure: 'unidad', unitPrice: 12, currency: 'USD', warehouseId: targetWarehouse.body.id }) });
  expectStatus(purchaseLine, 201, 'agregar línea OC');
  for (const status of ['PENDING_APPROVAL', 'APPROVED', 'ISSUED']) {
    const changed = await request(`/purchasing/purchase-orders/${purchaseOrder.body.id}/status`, { method: 'PATCH', headers: auth, body: JSON.stringify({ status }) });
    expectStatus(changed, 200, `pasar OC a ${status}`);
  }
  const receipt = await request(`/purchasing/purchase-orders/${purchaseOrder.body.id}/receive`, { method: 'POST', headers: auth, body: JSON.stringify({ receivedAt: '2026-12-04T12:00:00.000Z', reference: `E2E-REC-${suffix}`, lines: [{ lineId: purchaseLine.body.id, quantity: 2, warehouseId: targetWarehouse.body.id }] }) });
  expectStatus(receipt, 201, 'recibir OC');
  assert.equal(receipt.body.status, 'RECEIVED');
  const workOrderOptions = await request('/work-orders/options', { headers: auth });
  expectStatus(workOrderOptions, 200, 'opciones de OT');
  assert.ok(workOrderOptions.body.stockItems.some((stock) => stock.inventoryItem.id === inventoryItem.body.id && Number(stock.stockOnHand) > 0), 'las OT no reciben el inventario disponible');
  const transfer = await request('/inventory/transfers', { method: 'POST', headers: auth, body: JSON.stringify({ inventoryItemId: inventoryItem.body.id, fromWarehouseId: sourceWarehouse.body.id, toWarehouseId: targetWarehouse.body.id, quantity: 3, reference: `E2E-TR-${suffix}` }) });
  expectStatus(transfer, 201, 'registrar transferencia');
  assert.ok(transfer.body.transfer.transferNumber, 'transferencia sin documento');
  const reconciliation = await request('/inventory/reconciliations', { method: 'POST', headers: auth, body: JSON.stringify({ sourceSystem: 'VERSAT', periodFrom: '2026-01-01', periodTo: '2026-12-31', lines: [{ versatCode: `E2E-V-${suffix}`, warehouseCode: `E2E-V-B-${suffix}`, externalCode: `E2E-V-${suffix}`, externalQuantity: 3 }] }) });
  expectStatus(reconciliation, 201, 'crear conciliación');
  assert.equal(reconciliation.body.lines.length, 1);

  const flows = await request('/approvals/flows', { headers: auth });
  expectStatus(flows, 200, 'flujos de aprobación');
  const flow = flows.body.find((item) => item.flowCode === 'OT_AUTORIZACION');
  assert.ok(flow, 'falta el flujo OT_AUTORIZACION del seed');
  const flowCode = `E2E_${Date.now()}`;
  const createdFlow = await request('/approvals/flows', { method: 'POST', headers: auth, body: JSON.stringify({ flowCode, flowName: 'Flujo E2E', targetEntity: 'WORK_ORDER', levels: [{ levelOrder: 1, roleCode: 'ADMIN' }, { levelOrder: 2, roleCode: 'ADMIN' }] }) });
  expectStatus(createdFlow, 201, 'crear flujo multinivel');
  const approval = await request('/approvals/requests', { method: 'POST', headers: auth, body: JSON.stringify({ flowCode, targetEntity: 'WORK_ORDER', targetId: `e2e-${Date.now()}`, requestNote: 'Smoke test local' }) });
  expectStatus(approval, 201, 'crear aprobación');
  const decision = await request(`/approvals/requests/${approval.body.id}/decision`, { method: 'POST', headers: auth, body: JSON.stringify({ decision: 'APPROVED', notes: 'Smoke test local' }) });
  expectStatus(decision, 201, 'decidir aprobación');
  assert.equal(decision.body.status, 'PENDING');
  assert.equal(decision.body.currentLevel, 2);
  const finalDecision = await request(`/approvals/requests/${approval.body.id}/decision`, { method: 'POST', headers: auth, body: JSON.stringify({ decision: 'APPROVED', notes: 'Smoke test local segundo nivel' }) });
  expectStatus(finalDecision, 201, 'decidir segundo nivel');
  assert.equal(finalDecision.body.status, 'APPROVED');

  const client = catalogs.body.clients?.[0];
  assert.ok(client, 'se necesita un cliente sembrado para probar el portal');
  const email = `e2e-${Date.now()}@example.test`;
  const portalUser = await request('/external-portal/users', { method: 'POST', headers: auth, body: JSON.stringify({ clientId: client.id, email, password: 'Portal#2026' }) });
  expectStatus(portalUser, 201, 'crear usuario portal');
  const portalLogin = await request('/external-portal/login', { method: 'POST', body: JSON.stringify({ email, password: 'Portal#2026' }) });
  expectStatus(portalLogin, 201, 'login portal');
  const portalStatus = await request('/external-portal/work-orders/not-found-e2e', { headers: { Authorization: `Bearer ${portalLogin.body.accessToken}` } });
  expectStatus(portalStatus, 404, 'aislamiento portal');

  console.log('E2E_SMOKE_PASS');
}

main().catch((error) => { console.error(error.message); process.exit(1); });
