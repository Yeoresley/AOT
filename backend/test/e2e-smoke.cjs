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
