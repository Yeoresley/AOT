import { BadRequestException, Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { WorkOrderStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

type ReportKind = 'work-orders' | 'billing' | 'inventory';
type ReportFormat = 'json' | 'xlsx' | 'pdf';
type ReportData = { title: string; headers: string[]; rows: Array<Array<string | number>> };

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async generate(kindValue: string, filters: { from?: string; to?: string; status?: string }, format: ReportFormat) {
    if (!['work-orders', 'billing', 'inventory'].includes(kindValue)) throw new BadRequestException('Tipo de reporte no soportado');
    const kind = kindValue as ReportKind;
    const data = await this.buildData(kind, filters);
    if (format === 'json') return { format, data };
    if (format === 'xlsx') return { format, buffer: await this.toXlsx(data), contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', filename: `${kind}-${new Date().toISOString().slice(0, 10)}.xlsx` };
    return { format, buffer: await this.toPdf(data), contentType: 'application/pdf', filename: `${kind}-${new Date().toISOString().slice(0, 10)}.pdf` };
  }

  private async buildData(kind: ReportKind, filters: { from?: string; to?: string; status?: string }): Promise<ReportData> {
    const dateWhere = this.dateWhere(filters);
    if (kind === 'work-orders') {
      const validStatus = filters.status && Object.values(WorkOrderStatus).includes(filters.status as WorkOrderStatus) ? filters.status as WorkOrderStatus : undefined;
      const orders = await this.prisma.workOrder.findMany({ where: { deletedAt: null, ...(dateWhere ? { receivedAt: dateWhere } : {}), ...(validStatus ? { status: validStatus } : {}) }, include: { client: true, vehicle: true, costSummary: true }, orderBy: { receivedAt: 'desc' } });
      return { title: 'Reporte de órdenes de trabajo', headers: ['Folio', 'Fecha', 'Cliente', 'Matrícula', 'Actividad', 'Estado', 'Costo USD', 'Costo CUP', 'Factura USD', 'Factura CUP'], rows: orders.map((item) => [item.folio, item.receivedAt.toISOString().slice(0, 10), item.client.name, item.vehicle.plate, item.requestedActivity, item.status, Number(item.costSummary?.totalCostUsd ?? 0), Number(item.costSummary?.totalCostCup ?? 0), Number(item.costSummary?.invoiceTotalUsd ?? 0), Number(item.costSummary?.invoiceTotalCup ?? 0)]) };
    }
    if (kind === 'billing') {
      const invoices = await this.prisma.invoice.findMany({ where: dateWhere ? { issueDate: dateWhere } : undefined, include: { workOrder: { include: { client: true, vehicle: true } } }, orderBy: { issueDate: 'desc' } });
      return { title: 'Reporte de facturación', headers: ['Factura', 'Fecha', 'Folio OT', 'Cliente', 'Matrícula', 'Moneda', 'Estado', 'Total USD', 'Total CUP'], rows: invoices.map((item) => [item.invoiceNumber, item.issueDate.toISOString().slice(0, 10), item.workOrder.folio, item.workOrder.client.name, item.workOrder.vehicle.plate, item.currency, item.status, Number(item.totalUsd), Number(item.totalCup)]) };
    }
    const items = await this.prisma.inventoryItem.findMany({ where: { deletedAt: null }, include: { stocks: { include: { warehouse: true } } }, orderBy: { sku: 'asc' } });
    return { title: 'Reporte de inventario', headers: ['Código', 'Descripción', 'Unidad', 'Almacén', 'Existencia', 'Costo USD', 'Costo CUP', 'Mínimo'], rows: items.flatMap((item) => item.stocks.length ? item.stocks.map((stock) => [item.sku, item.description, item.unitMeasure, stock.warehouse.name, Number(stock.stockOnHand), Number(stock.averageCostUsd), Number(stock.averageCostCup), Number(item.minStock)]) : [[item.sku, item.description, item.unitMeasure, 'Sin almacén', Number(item.stockOnHand), Number(item.averageCostUsd), Number(item.averageCostCup), Number(item.minStock)]]) };
  }

  private dateWhere(filters: { from?: string; to?: string }) {
    const from = filters.from ? new Date(`${filters.from}T00:00:00`) : undefined;
    const to = filters.to ? new Date(`${filters.to}T23:59:59.999`) : undefined;
    if (from && Number.isNaN(from.getTime())) throw new BadRequestException('Fecha inicial inválida');
    if (to && Number.isNaN(to.getTime())) throw new BadRequestException('Fecha final inválida');
    if (from && to && from > to) throw new BadRequestException('El período es inválido');
    return from || to ? { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } : undefined;
  }

  private async toXlsx(data: ReportData) {
    const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet(data.title.slice(0, 31));
    sheet.columns = data.headers.map((header) => ({ header, key: header, width: Math.max(14, Math.min(32, header.length + 6)) }));
    data.rows.forEach((values) => sheet.addRow(values));
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }; sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '1E3A8A' } }; sheet.autoFilter = { from: 'A1', to: `${String.fromCharCode(64 + Math.min(data.headers.length, 26))}1` }; sheet.views = [{ state: 'frozen', ySplit: 1 }];
    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  private toPdf(data: ReportData): Promise<Buffer> {
    return new Promise((resolve) => { const document = new PDFDocument({ margin: 36, size: 'A4', layout: 'landscape' }); const chunks: Buffer[] = []; document.on('data', (chunk) => chunks.push(chunk)); document.on('end', () => resolve(Buffer.concat(chunks))); document.fontSize(16).text(data.title); document.fontSize(8).fillColor('#64748b').text(`Generado: ${new Date().toLocaleString('es-CU')}`); document.moveDown(); data.rows.forEach((row) => { document.fillColor('#0f172a').fontSize(8).text(row.map((value, index) => `${data.headers[index]}: ${value}`).join('  |  '), { lineGap: 3 }); }); document.end(); });
  }
}
