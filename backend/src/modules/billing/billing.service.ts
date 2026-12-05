import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Currency, ExchangeRateType, Prisma, WorkOrderStatus } from '@prisma/client';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { PrismaService } from '../../database/prisma.service';
import { IssueInvoicesDto, RecordPaymentDto } from './billing.dto';

const invoiceInclude = {
  workOrder: {
    include: {
      client: true,
      vehicle: true,
      establishment: true,
      costSummary: true,
    },
  },
  receivableItems: { include: { payments: { orderBy: { receivedAt: 'desc' as const } } } },
} satisfies Prisma.InvoiceInclude;

@Injectable()
export class BillingService {
  constructor(private readonly prisma: PrismaService) {}

  async listInvoices() {
    return this.prisma.invoice.findMany({
      include: invoiceInclude,
      orderBy: { issueDate: 'desc' },
    });
  }

  async exportInvoice(id: string, format: 'pdf' | 'xlsx') {
    const invoice = await this.prisma.invoice.findUnique({ where: { id }, include: invoiceInclude });
    if (!invoice) throw new NotFoundException('Factura no encontrada');
    const currency = invoice.currency;
    const total = Number(currency === Currency.USD ? invoice.totalUsd : invoice.totalCup);
    const summary = invoice.workOrder.costSummary;
    const rows: Array<[string, number]> = summary ? [
      ['Mano de obra', Number(currency === Currency.USD ? summary.salaryUsd : summary.salaryCup)],
      ['Gastos asociados', Number(currency === Currency.USD ? summary.salaryOverheadUsd : summary.salaryOverheadCup)],
      ['Depreciación de equipos', Number(currency === Currency.USD ? summary.depreciationUsd : summary.depreciationCup)],
      ['Insumos', Number(currency === Currency.USD ? summary.consumablesUsd : summary.consumablesCup)],
      ['Piezas y partes', Number(currency === Currency.USD ? summary.ppaUsd : summary.ppaCup)],
      ['Servicios subcontratados', Number(currency === Currency.USD ? summary.outsourcedUsd : summary.outsourcedCup)],
      ['Margen comercial', Number(currency === Currency.USD ? summary.marginUsd : summary.marginCup)],
    ] : [];
    const filename = `${invoice.invoiceNumber}.${format}`;
    if (format === 'xlsx') {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Factura');
      sheet.addRow([invoice.workOrder.establishment.name]);
      sheet.addRow([invoice.workOrder.establishment.address]);
      sheet.addRow([`Factura ${currency}`, invoice.invoiceNumber]);
      sheet.addRow(['Cliente', invoice.workOrder.client.name, 'Correo', invoice.workOrder.client.email ?? '']);
      sheet.addRow(['Orden', invoice.workOrder.folio, 'Vehículo', `${invoice.workOrder.vehicle.plate} · ${invoice.workOrder.vehicle.brand} ${invoice.workOrder.vehicle.model}`]);
      sheet.addRow(['Emisión', invoice.issueDate, 'Vencimiento', invoice.dueDate ?? '']);
      sheet.addRow([]);
      sheet.addRow(['Concepto', `Importe ${currency}`]);
      rows.forEach((row) => sheet.addRow(row));
      sheet.addRow([`Total ${currency}`, total]);
      sheet.getColumn(1).width = 32;
      sheet.getColumn(2).width = 22;
      sheet.getColumn(3).width = 18;
      sheet.getColumn(4).width = 42;
      sheet.getRow(1).font = { bold: true, size: 15 };
      sheet.getRow(3).font = { bold: true, size: 13 };
      sheet.getRow(8).font = { bold: true };
      sheet.getRow(9 + rows.length).font = { bold: true };
      return { buffer: Buffer.from(await workbook.xlsx.writeBuffer()), contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', filename };
    }
    const buffer = await new Promise<Buffer>((resolve) => {
      const document = new PDFDocument({ margin: 48, size: 'A4' });
      const chunks: Buffer[] = [];
      document.on('data', (chunk) => chunks.push(chunk));
      document.on('end', () => resolve(Buffer.concat(chunks)));
      document.fontSize(16).fillColor('#0f172a').text(invoice.workOrder.establishment.name);
      document.fontSize(9).fillColor('#64748b').text(invoice.workOrder.establishment.address);
      if (invoice.workOrder.establishment.taxId) document.text(`Identificación fiscal: ${invoice.workOrder.establishment.taxId}`);
      document.moveDown().fontSize(18).fillColor('#0f172a').text(`Factura ${currency}`);
      document.fontSize(10).text(invoice.invoiceNumber);
      document.moveDown().fontSize(10).text(`Cliente: ${invoice.workOrder.client.name}`);
      if (invoice.workOrder.client.taxId) document.text(`Identificación: ${invoice.workOrder.client.taxId}`);
      if (invoice.workOrder.client.email) document.text(`Correo: ${invoice.workOrder.client.email}`);
      document.text(`Orden: ${invoice.workOrder.folio}`);
      document.text(`Vehículo: ${invoice.workOrder.vehicle.plate} · ${invoice.workOrder.vehicle.brand} ${invoice.workOrder.vehicle.model}`);
      document.text(`Emisión: ${invoice.issueDate.toLocaleDateString('es-CU')} · Vencimiento: ${invoice.dueDate?.toLocaleDateString('es-CU') ?? '—'}`);
      document.moveDown().font('Helvetica-Bold').text('Concepto', 48, document.y, { continued: true }).text(`Importe ${currency}`, { align: 'right' });
      document.font('Helvetica');
      rows.forEach(([label, value]) => document.text(label, 48, document.y, { continued: true }).text(value.toFixed(2), { align: 'right' }));
      document.moveDown().font('Helvetica-Bold').text(`Total: ${total.toFixed(2)} ${currency}`, { align: 'right' });
      if (invoice.workOrder.establishment.footerNote) document.moveDown(2).font('Helvetica').fontSize(8).fillColor('#64748b').text(invoice.workOrder.establishment.footerNote);
      document.end();
    });
    return { buffer, contentType: 'application/pdf', filename };
  }

  async listReadyToInvoice() {
    return this.prisma.workOrder.findMany({
      where: { status: WorkOrderStatus.CLOSED, invoices: { none: {} } },
      include: { client: true, vehicle: true, establishment: true, costSummary: true },
      orderBy: { closedAt: 'desc' },
    });
  }

  async issueInvoices(workOrderId: string, dto: IssueInvoicesDto) {
    const dueDate = dto.dueDate ? new Date(dto.dueDate) : new Date();
    const issueDate = new Date();
    if (Number.isNaN(dueDate.getTime())) throw new BadRequestException('Fecha de vencimiento inválida');
    dueDate.setHours(23, 59, 59, 999);
    const rateType = (dto.rateType ?? 'BCC') as ExchangeRateType;

    await this.prisma.$transaction(async (tx) => {
      const order = await tx.workOrder.findUnique({
        where: { id: workOrderId },
        include: { costSummary: true, invoices: { select: { currency: true } } },
      });
      if (!order) throw new NotFoundException('Orden de trabajo no encontrada');
      if (order.status !== WorkOrderStatus.CLOSED || !order.closedAt) {
        throw new BadRequestException('Solo se puede facturar una orden cerrada y entregada');
      }
      if (!order.costSummary) throw new BadRequestException('La orden no tiene un resumen de costos de cierre');
      const rate = await tx.exchangeRate.findFirst({ where: { date: { lte: issueDate } }, orderBy: { date: 'desc' } });
      if (!rate) throw new BadRequestException('Registra una tasa BCC/TCT vigente antes de facturar');
      const exchangeRate = Number(rateType === ExchangeRateType.BCC ? rate.bccRate : rate.tctRate);

      const existing = new Set(order.invoices.map((invoice) => invoice.currency));
      for (const currency of [Currency.USD, Currency.CUP]) {
        if (existing.has(currency)) continue;
        const isUsd = currency === Currency.USD;
        const number = `FAC-${currency}-${order.folio}-${order.id.slice(-6)}`;
        const invoice = await tx.invoice.create({
          data: {
            invoiceNumber: number,
            workOrderId,
            currency,
            issueDate,
            dueDate,
            status: 'ISSUED',
            rateType,
            exchangeRateId: rate.id,
            exchangeRate,
            subtotalUsd: isUsd ? order.costSummary.totalCostUsd : 0,
            subtotalCup: isUsd ? 0 : order.costSummary.totalCostCup,
            totalUsd: isUsd ? order.costSummary.invoiceTotalUsd : 0,
            totalCup: isUsd ? 0 : order.costSummary.invoiceTotalCup,
          },
        });
        await tx.receivableItem.create({
          data: {
            invoiceId: invoice.id,
            dueDate,
            amountUsd: isUsd ? order.costSummary.invoiceTotalUsd : 0,
            amountCup: isUsd ? 0 : order.costSummary.invoiceTotalCup,
            paidUsd: 0,
            paidCup: 0,
            status: 'OPEN',
          },
        });
      }
    });

    return this.prisma.invoice.findMany({
      where: { workOrderId },
      include: invoiceInclude,
      orderBy: { currency: 'asc' },
    });
  }

  async listReceivables() {
    return this.prisma.receivableItem.findMany({
      where: { status: { in: ['OPEN', 'PARTIALLY_PAID'] } },
      include: {
        invoice: {
          include: {
            workOrder: { include: { client: true, vehicle: true, establishment: true } },
          },
        },
        payments: { orderBy: { receivedAt: 'desc' } },
      },
      orderBy: { dueDate: 'asc' },
    });
  }

  async recordPayment(receivableItemId: string, dto: RecordPaymentDto, receivedBy: string) {
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.receivableItem.findUnique({
        where: { id: receivableItemId },
        include: { invoice: true },
      });
      if (!item) throw new NotFoundException('Cuenta por cobrar no encontrada');

      const isUsd = item.invoice.currency === Currency.USD;
      const amountDue = Number(isUsd ? item.amountUsd : item.amountCup);
      const alreadyPaid = Number(isUsd ? item.paidUsd : item.paidCup);
      const remaining = amountDue - alreadyPaid;
      const overage = Math.max(0, dto.amount - remaining);
      if (overage > 0.00005 && !dto.overageType) throw new BadRequestException('Selecciona si el excedente es propina u otro ingreso, o crédito a favor del cliente');
      const appliedAmount = Math.min(dto.amount, remaining);

      const update = await tx.receivableItem.updateMany({
        where: isUsd
          ? { id: item.id, paidUsd: item.paidUsd }
          : { id: item.id, paidCup: item.paidCup },
        data: {
          ...(isUsd ? { paidUsd: { increment: appliedAmount } } : { paidCup: { increment: appliedAmount } }),
          status: appliedAmount >= remaining - 0.00005 ? 'PAID' : 'PARTIALLY_PAID',
        },
      });
      if (update.count !== 1) throw new BadRequestException('La cuenta cambió durante el cobro; actualiza e inténtalo nuevamente');

      const payment = await tx.receivablePayment.create({
        data: {
          receivableItemId,
          currency: item.invoice.currency,
          amount: dto.amount,
          appliedAmount,
          overageAmount: overage,
          overageType: overage > 0.00005 ? dto.overageType : null,
          paymentMethod: dto.paymentMethod,
          reference: dto.reference?.trim() || null,
          receivedBy,
        },
      });
      const status = appliedAmount >= remaining - 0.00005 ? 'PAID' : 'PARTIALLY_PAID';
      await tx.invoice.update({ where: { id: item.invoiceId }, data: { status } });
      return { payment, status };
    });
  }
}
