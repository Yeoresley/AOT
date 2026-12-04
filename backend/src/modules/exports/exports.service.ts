import { BadRequestException, Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { createHash } from 'crypto';
import { InventoryMovementType, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

type ExportType = 'ZOHO_INVOICES' | 'VERSAT_OUT' | 'INVENTORY_SUMMARY';
type ExportFilters = { from?: string; to?: string };
type ExportRow = { entityType: string; entityId: string; values: Array<string | number>; };

@Injectable()
export class ExportsService {
  constructor(private readonly prisma: PrismaService) {}

  async listBatches() {
    return this.prisma.exportBatch.findMany({
      select: { id: true, type: true, status: true, format: true, filename: true, rowCount: true, createdAt: true, createdById: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async generate(typeValue: string, filters: ExportFilters, _format: 'xlsx', userId: string) {
    if (!['ZOHO_INVOICES', 'VERSAT_OUT', 'INVENTORY_SUMMARY'].includes(typeValue)) throw new BadRequestException('Tipo de exportación no soportado');
    const type = typeValue as ExportType;
    const range = this.dateRange(filters);
    const { headers, rows } = await this.buildRows(type, range);
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Rapitrans OT';
    const sheet = workbook.addWorksheet(type === 'ZOHO_INVOICES' ? 'Zoho' : type === 'VERSAT_OUT' ? 'Versat' : 'Salidas');
    sheet.columns = headers.map((header) => ({ header, key: header, width: Math.max(14, Math.min(34, header.length + 7)) }));
    rows.forEach((row) => sheet.addRow(row.values));
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '0F3D8F' } };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    sheet.autoFilter = { from: 'A1', to: `${String.fromCharCode(64 + Math.min(headers.length, 26))}1` };
    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    const filename = `${type.toLowerCase()}-${new Date().toISOString().slice(0, 10)}-${Date.now().toString().slice(-6)}.xlsx`;
    const batch = await this.prisma.exportBatch.create({
      data: {
        type,
        format: 'XLSX',
        filename,
        rowCount: rows.length,
        periodFrom: range?.gte ?? null,
        periodTo: range?.lte ?? null,
        fileHash: createHash('sha256').update(buffer).digest('hex'),
        notes: type === 'ZOHO_INVOICES' ? 'Importación manual: AOT no confirma aceptación en Zoho.' : type === 'VERSAT_OUT' ? 'Plantilla canónica AOT pendiente de ajustar al formato confirmado de CIVersat.' : null,
        createdById: userId,
        items: { create: rows.map((row) => ({ entityType: row.entityType, entityId: row.entityId, externalKey: row.entityId })) },
      },
    });
    await this.prisma.auditLog.create({ data: { userId, action: 'EXPORT_GENERATED', entity: 'EXPORT_BATCH', entityId: batch.id, payload: { type, filename, rowCount: rows.length, format: 'XLSX' } } });
    return { buffer, filename, contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
  }

  private async buildRows(type: ExportType, range?: Prisma.DateTimeFilter) {
    if (type === 'ZOHO_INVOICES') {
      const invoices = await this.prisma.invoice.findMany({ where: range ? { issueDate: range } : undefined, include: { workOrder: { include: { client: true, vehicle: true } } }, orderBy: { issueDate: 'asc' } });
      return { headers: ['Número de factura', 'Cliente', 'Fecha', 'Moneda', 'Total USD', 'Total CUP', 'Folio OT', 'Matrícula', 'Estado'], rows: invoices.map((invoice): ExportRow => ({ entityType: 'INVOICE', entityId: invoice.id, values: [invoice.invoiceNumber, invoice.workOrder.client.name, invoice.issueDate.toISOString().slice(0, 10), invoice.currency, Number(invoice.totalUsd), Number(invoice.totalCup), invoice.workOrder.folio, invoice.workOrder.vehicle.plate, invoice.status] })) };
    }
    if (type === 'VERSAT_OUT') {
      const movements = await this.prisma.inventoryMovement.findMany({ where: { type: InventoryMovementType.OUT, ...(range ? { createdAt: range } : {}) }, include: { inventoryItem: true, warehouse: true }, orderBy: { createdAt: 'asc' } });
      const missing = movements.filter((movement) => !movement.inventoryItem.versatCode || !(movement.warehouse.versatCode || movement.warehouse.code));
      if (missing.length) throw new BadRequestException(`Hay ${missing.length} salida(s) sin código Versat de producto o almacén. Completa el catálogo antes de exportar.`);
      return { headers: ['Fecha', 'Documento / referencia', 'Código AOT', 'Código Versat', 'Descripción', 'Código almacén Versat', 'Almacén', 'Cantidad', 'Unidad', 'Costo CUP', 'Costo USD'], rows: movements.map((movement): ExportRow => ({ entityType: 'INVENTORY_MOVEMENT', entityId: movement.id, values: [movement.createdAt.toISOString().slice(0, 10), movement.reference ?? '', movement.inventoryItem.sku, movement.inventoryItem.versatCode ?? '', movement.inventoryItem.description, movement.warehouse.versatCode ?? movement.warehouse.code ?? '', movement.warehouse.name, Number(movement.quantity), movement.inventoryItem.unitMeasure, Number(movement.unitCostCup), Number(movement.unitCostUsd)] })) };
    }
    const movements = await this.prisma.inventoryMovement.findMany({ where: { type: InventoryMovementType.OUT, ...(range ? { createdAt: range } : {}) }, include: { inventoryItem: true, warehouse: true }, orderBy: { createdAt: 'asc' } });
    return { headers: ['Fecha', 'Código AOT', 'Código TKC', 'Código Versat', 'Descripción', 'Almacén', 'Cantidad', 'Unidad', 'Costo CUP', 'Costo USD', 'Referencia'], rows: movements.map((movement): ExportRow => ({ entityType: 'INVENTORY_MOVEMENT', entityId: movement.id, values: [movement.createdAt.toISOString().slice(0, 10), movement.inventoryItem.sku, movement.inventoryItem.tkcCode ?? '', movement.inventoryItem.versatCode ?? '', movement.inventoryItem.description, movement.warehouse.name, Number(movement.quantity), movement.inventoryItem.unitMeasure, Number(movement.unitCostCup), Number(movement.unitCostUsd), movement.reference ?? ''] })) };
  }

  private dateRange(filters: ExportFilters): Prisma.DateTimeFilter | undefined {
    const from = filters.from ? new Date(`${filters.from}T00:00:00`) : undefined;
    const to = filters.to ? new Date(`${filters.to}T23:59:59.999`) : undefined;
    if (from && Number.isNaN(from.getTime())) throw new BadRequestException('Fecha inicial inválida');
    if (to && Number.isNaN(to.getTime())) throw new BadRequestException('Fecha final inválida');
    if (from && to && from > to) throw new BadRequestException('El período es inválido');
    return from || to ? { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } : undefined;
  }
}
