import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async overview() {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const [statusRows, costTotals, invoiceTotals, recentOrders, todayReceived, todayClosed, monthReceived, monthClosed, monthInvoices, pendingReceivables] = await Promise.all([
      this.prisma.workOrder.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.workOrderCostSummary.aggregate({
        _sum: { totalCostUsd: true, totalCostCup: true, invoiceTotalUsd: true, invoiceTotalCup: true },
      }),
      this.prisma.invoice.aggregate({
        _sum: { totalUsd: true, totalCup: true },
        _count: { _all: true },
      }),
      this.prisma.workOrder.count({ where: { createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } } }),
      this.prisma.workOrder.count({ where: { receivedAt: { gte: startOfDay } } }),
      this.prisma.workOrder.count({ where: { closedAt: { gte: startOfDay } } }),
      this.prisma.workOrder.count({ where: { receivedAt: { gte: startOfMonth } } }),
      this.prisma.workOrder.count({ where: { closedAt: { gte: startOfMonth } } }),
      this.prisma.invoice.aggregate({
        where: { issueDate: { gte: startOfMonth } },
        _count: { _all: true },
        _sum: { totalUsd: true, totalCup: true },
      }),
      this.prisma.receivableItem.aggregate({
        where: { status: { not: 'PAID' } },
        _sum: { amountUsd: true, amountCup: true, paidUsd: true, paidCup: true },
      }),
    ]);

    const byStatus = Object.fromEntries(statusRows.map((row) => [row.status, row._count._all]));
    const open = statusRows
      .filter((row) => !['CLOSED', 'CANCELED'].includes(row.status))
      .reduce((total, row) => total + row._count._all, 0);

    return {
      generatedAt: new Date().toISOString(),
      workOrders: { open, closed: byStatus.CLOSED ?? 0, canceled: byStatus.CANCELED ?? 0, byStatus },
      last30Days: { received: recentOrders },
      today: { received: todayReceived, closed: todayClosed },
      month: {
        received: monthReceived,
        closed: monthClosed,
        invoiceCount: monthInvoices._count._all,
        billedUsd: Number(monthInvoices._sum.totalUsd ?? 0),
        billedCup: Number(monthInvoices._sum.totalCup ?? 0),
      },
      costs: {
        totalUsd: Number(costTotals._sum.totalCostUsd ?? 0),
        totalCup: Number(costTotals._sum.totalCostCup ?? 0),
        billedUsd: Number(costTotals._sum.invoiceTotalUsd ?? 0),
        billedCup: Number(costTotals._sum.invoiceTotalCup ?? 0),
      },
      invoicing: {
        invoiceCount: invoiceTotals._count._all,
        totalUsd: Number(invoiceTotals._sum.totalUsd ?? 0),
        totalCup: Number(invoiceTotals._sum.totalCup ?? 0),
      },
      receivables: {
        pendingUsd: Number(pendingReceivables._sum.amountUsd ?? 0) - Number(pendingReceivables._sum.paidUsd ?? 0),
        pendingCup: Number(pendingReceivables._sum.amountCup ?? 0) - Number(pendingReceivables._sum.paidCup ?? 0),
      },
    };
  }
}
