import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async overview() {
    const [statusRows, costTotals, invoiceTotals, recentOrders] = await Promise.all([
      this.prisma.workOrder.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.workOrderCostSummary.aggregate({
        _sum: { totalCostUsd: true, totalCostCup: true, invoiceTotalUsd: true, invoiceTotalCup: true },
      }),
      this.prisma.invoice.aggregate({
        _sum: { totalUsd: true, totalCup: true },
        _count: { _all: true },
      }),
      this.prisma.workOrder.count({ where: { createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } } }),
    ]);

    const byStatus = Object.fromEntries(statusRows.map((row) => [row.status, row._count._all]));
    const open = statusRows
      .filter((row) => !['CLOSED', 'CANCELED'].includes(row.status))
      .reduce((total, row) => total + row._count._all, 0);

    return {
      generatedAt: new Date().toISOString(),
      workOrders: { open, closed: byStatus.CLOSED ?? 0, canceled: byStatus.CANCELED ?? 0, byStatus },
      last30Days: { received: recentOrders },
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
    };
  }
}
