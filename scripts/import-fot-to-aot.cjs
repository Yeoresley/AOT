#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { PrismaClient } = require('../backend/node_modules/@prisma/client');

const DEFAULT_FOT_ROOT = process.env.FOT_RAPITRANS_ROOT || 'X:\\ChatGPT\\FOT_Rapi\\Salidas';
const SOURCE_CONTRACT = 'aot-fot-sync-v1';
const prisma = new PrismaClient();

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function hasFlag(name) {
  return process.argv.includes(name);
}

function asText(value) {
  return value === null || value === undefined ? '' : String(value).trim();
}

function asNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function asDate(value) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function sha1(value) {
  return crypto.createHash('sha1').update(String(value)).digest('hex').slice(0, 12).toUpperCase();
}

function findLatestExport(source) {
  const absolute = path.resolve(source);
  if (fs.statSync(absolute).isFile()) return absolute;
  const direct = path.join(absolute, 'AOT', 'aot_fot_sync.json');
  if (fs.existsSync(direct)) return direct;
  const candidates = [];
  for (const entry of fs.readdirSync(absolute, { withFileTypes: true })) {
    const candidate = path.join(absolute, entry.name, 'AOT', 'aot_fot_sync.json');
    if (entry.isDirectory() && fs.existsSync(candidate)) {
      candidates.push({ file: candidate, mtime: fs.statSync(candidate).mtimeMs });
    }
  }
  candidates.sort((a, b) => b.mtime - a.mtime);
  if (!candidates[0]) throw new Error(`No se encontró aot_fot_sync.json en ${absolute}`);
  return candidates[0].file;
}

function loadContract(file) {
  const contract = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (contract.contract !== SOURCE_CONTRACT) {
    throw new Error(`Contrato FOT no soportado: ${contract.contract || 'sin versión'}`);
  }
  if (!Array.isArray(contract.inventory_items) || !Array.isArray(contract.work_orders)) {
    throw new Error('El contrato FOT está incompleto: faltan inventory_items o work_orders.');
  }
  return contract;
}

function lineDescription(order) {
  const unique = new Set(order.lines.map((line) => asText(line.description)).filter(Boolean));
  return [...unique].join('; ').slice(0, 180) || 'Importación histórica desde FOT-Rapitrans';
}

function traceability(contract, order) {
  return JSON.stringify({
    sourceSystem: contract.source_system,
    contract: contract.contract,
    generatedAt: contract.generated_at,
    externalId: order.external_id,
    business: order.business,
    sourceFiles: [...new Set(order.lines.map((line) => line.source?.file).filter(Boolean))],
  }).slice(0, 180);
}

async function findOrCreateEstablishment() {
  const existing = await prisma.establishment.findFirst({ where: { name: 'Taller Central', deletedAt: null } });
  if (existing) return { record: existing, created: false };
  return {
    record: await prisma.establishment.create({ data: { name: 'Taller Central', address: 'Zona Industrial, La Habana' } }),
    created: true,
  };
}

async function findOrCreateClient(name, dryRun, report) {
  const normalized = asText(name) || 'Cliente FOT sin nombre';
  const existing = await prisma.client.findFirst({ where: { name: normalized, deletedAt: null } });
  if (existing || dryRun) return { record: existing, created: false };
  const record = await prisma.client.create({ data: { name: normalized, marginUsdPct: 0, marginCupPct: 0 } });
  report.created.clients += 1;
  return { record, created: true };
}

async function findOrCreateVehicle(plate, dryRun, report) {
  const normalized = asText(plate);
  if (!normalized || normalized.toUpperCase() === 'CHAPA NO REGISTRADA') return { record: null, created: false };
  const existing = await prisma.vehicle.findUnique({ where: { plate: normalized } });
  if (existing || dryRun) return { record: existing, created: false };
  const record = await prisma.vehicle.create({ data: { plate: normalized, brand: 'PENDIENTE_FOT', model: 'PENDIENTE_FOT' } });
  report.created.vehicles += 1;
  return { record, created: true };
}

async function syncInventoryItem(item, dryRun, report) {
  const sku = asText(item.sku);
  if (!sku) return null;
  const existing = await prisma.inventoryItem.findUnique({ where: { sku } });
  if (existing) {
    if (!dryRun && existing.deletedAt) await prisma.inventoryItem.update({ where: { id: existing.id }, data: { deletedAt: null } });
    report.inventory.existing += 1;
    return existing;
  }
  report.inventory.new += 1;
  if (dryRun) return null;
  return prisma.inventoryItem.create({
    data: {
      sku,
      description: asText(item.description) || 'INSUMO FOT SIN DESCRIPCIÓN',
      unitMeasure: asText(item.unit_measure) || 'N/D',
      stockOnHand: 0,
      minStock: 0,
      averageCostUsd: 0,
      averageCostCup: 0,
    },
  });
}

async function syncOrder(contract, establishment, order, dryRun, report) {
  const customer = await findOrCreateClient(order.customer, dryRun, report);
  const vehicle = await findOrCreateVehicle(order.plate, dryRun, report);
  const plate = asText(order.plate);
  const invalidPlate = !plate || plate.toUpperCase() === 'CHAPA NO REGISTRADA';
  if (invalidPlate || (!dryRun && !vehicle.record)) {
    report.blocked += 1;
    report.warnings.push(`${order.external_id}: no se importó la OT porque no tiene chapa válida.`);
    return;
  }
  if (dryRun) {
    report.orders.existingOrPending += 1;
    report.orders.consumablesPending += order.lines.filter((line) => asText(line.code) && asNumber(line.quantity, 0) > 0).length;
    report.orders.invoicesPending += asNumber(order.total_usd) > 0 ? 1 : 0;
    return;
  }

  const folio = asText(order.external_id);
  const existing = await prisma.workOrder.findUnique({ where: { establishmentId_folio: { establishmentId: establishment.id, folio } } });
  let workOrder = existing;
  if (!workOrder) {
    workOrder = await prisma.workOrder.create({
      data: {
        folio,
        status: 'PENDING_CLOSURE',
        establishmentId: establishment.id,
        clientId: customer.record.id,
        vehicleId: vehicle.record.id,
        priority: 'NORMAL',
        deliveredBy: 'FOT-Rapitrans',
        receivedBy: 'FOT-Rapitrans',
        receivedAt: asDate(order.date_from || order.date_to),
        requestedActivity: lineDescription(order),
        vehicleConditionNotes: 'Importación histórica FOT. Condición de entrada no consta en el origen.',
        visibleIncidents: order.lines.some((line) => !asText(line.code)) ? 'Existen líneas sin código de insumo en el origen FOT.' : 'Sin incidencias de código detectadas.',
        initialTraceability: traceability(contract, order),
      },
    });
    await prisma.workOrderStatusHistory.create({
      data: { workOrderId: workOrder.id, toStatus: 'PENDING_CLOSURE', changedBy: 'FOT-Rapitrans', notes: 'Importación histórica pendiente de cierre operativo.' },
    });
    report.created.workOrders += 1;
  } else {
    report.orders.existing += 1;
  }

  for (const line of order.lines) {
    const code = asText(line.code);
    const quantity = asNumber(line.quantity, NaN);
    if (!code || !Number.isFinite(quantity) || quantity <= 0) {
      if (!code) report.warnings.push(`${order.external_id}: línea sin código, conservada solo en trazabilidad.`);
      continue;
    }
    const voucherNumber = `FOT-${sha1(`${order.external_id}|${line.source?.file}|${line.source?.sheet}|${line.source?.row}`)}`;
    const existingConsumable = await prisma.consumableEntry.findFirst({ where: { workOrderId: workOrder.id, voucherNumber } });
    if (existingConsumable) {
      report.orders.consumablesExisting += 1;
      continue;
    }
    await prisma.consumableEntry.create({
      data: {
        workOrderId: workOrder.id,
        date: asDate(line.work_date || order.date_from || order.date_to),
        voucherNumber,
        item: asText(line.description) || code,
        unitMeasure: asText(line.unit_measure) || 'N/D',
        quantity,
        costUsd: asNumber(line.amount_usd),
        costCup: asNumber(line.amount_cup),
        notes: `SKU ${code}. Importe de origen FOT; validar naturaleza de costo/precio. Fuente: ${line.source?.file || 'N/D'} fila ${line.source?.row || 'N/D'}.`,
      },
    });
    report.created.consumables += 1;
  }

  const totalUsd = asNumber(order.total_usd);
  if (totalUsd > 0) {
    const invoiceNumber = `FOT-${sha1(`${order.external_id}|USD`)}`;
    const existingInvoice = await prisma.invoice.findUnique({ where: { invoiceNumber } });
    if (!existingInvoice) {
      await prisma.invoice.create({
        data: {
          invoiceNumber,
          workOrderId: workOrder.id,
          currency: 'USD',
          issueDate: asDate(order.date_to || order.date_from),
          dueDate: asDate(order.date_to || order.date_from),
          status: 'IMPORTED_REVIEW',
          subtotalUsd: totalUsd,
          subtotalCup: asNumber(order.total_cup),
          totalUsd,
          totalCup: asNumber(order.total_cup),
        },
      });
      report.created.invoices += 1;
    } else {
      report.orders.invoicesExisting += 1;
    }
  }
}

async function main() {
  const source = argValue('--source') || DEFAULT_FOT_ROOT;
  const dryRun = !hasFlag('--apply');
  const sourceFile = findLatestExport(source);
  const contract = loadContract(sourceFile);
  const report = {
    sourceFile,
    mode: dryRun ? 'dry-run' : 'apply',
    contract: contract.contract,
    created: { clients: 0, vehicles: 0, workOrders: 0, consumables: 0, invoices: 0 },
    inventory: { new: 0, existing: 0 },
    orders: { existing: 0, existingOrPending: 0, consumablesPending: 0, consumablesExisting: 0, invoicesPending: 0, invoicesExisting: 0 },
    blocked: 0,
    warnings: [],
  };
  console.log(`FOT -> AOT (${dryRun ? 'dry-run' : 'apply'})`);
  console.log(`Fuente: ${sourceFile}`);
  console.log(`Insumos codificados: ${contract.inventory_items.length}`);
  console.log(`Órdenes: ${contract.work_orders.length}`);
  if (dryRun) {
    for (const item of contract.inventory_items) await syncInventoryItem(item, true, report);
    for (const order of contract.work_orders) await syncOrder(contract, { id: 'dry-run' }, order, true, report);
  } else {
    const establishment = await findOrCreateEstablishment();
    for (const item of contract.inventory_items) await syncInventoryItem(item, false, report);
    for (const order of contract.work_orders) await syncOrder(contract, establishment.record, order, false, report);
    await prisma.auditLog.create({
      data: {
        action: 'FOT_SYNC',
        entity: 'FOT_IMPORT',
        payload: report,
      },
    });
  }
  console.log(JSON.stringify(report, null, 2));
  if (report.warnings.length) console.log(`Advertencias: ${report.warnings.length}`);
}

main()
  .catch((error) => {
    console.error(`ERROR: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

