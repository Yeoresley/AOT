import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  listStocks(filters: { warehouseId?: string; inventoryItemId?: string }) {
    return this.prisma.inventoryStock.findMany({
      where: {
        warehouseId: filters.warehouseId,
        inventoryItemId: filters.inventoryItemId,
        warehouse: { deletedAt: null },
        inventoryItem: { deletedAt: null },
      },
      include: {
        inventoryItem: { select: { id: true, sku: true, description: true, unitMeasure: true, minStock: true, maxStock: true } },
        warehouse: { select: { id: true, code: true, name: true } },
        movements: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: [{ warehouse: { name: 'asc' } }, { inventoryItem: { description: 'asc' } }],
    });
  }

  listMovements(filters: { warehouseId?: string; inventoryItemId?: string }) {
    return this.prisma.inventoryMovement.findMany({
      where: {
        warehouseId: filters.warehouseId,
        inventoryItemId: filters.inventoryItemId,
        warehouse: { deletedAt: null },
        inventoryItem: { deletedAt: null },
      },
      include: {
        inventoryItem: { select: { sku: true, description: true, unitMeasure: true } },
        warehouse: { select: { code: true, name: true } },
        InventoryStock: { select: { id: true, stockOnHand: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
  }

  async summary() {
    const stocks = await this.prisma.inventoryStock.findMany({
      where: { warehouse: { deletedAt: null }, inventoryItem: { deletedAt: null } },
      select: { stockOnHand: true, warehouseId: true, inventoryItemId: true, averageCostUsd: true, averageCostCup: true },
    });
    return {
      stockRows: stocks.length,
      positiveRows: stocks.filter((stock) => Number(stock.stockOnHand) > 0).length,
      zeroRows: stocks.filter((stock) => Number(stock.stockOnHand) === 0).length,
      totalUnits: stocks.reduce((sum, stock) => sum + Number(stock.stockOnHand), 0),
      valuationUsd: stocks.reduce((sum, stock) => sum + Number(stock.stockOnHand) * Number(stock.averageCostUsd), 0),
      valuationCup: stocks.reduce((sum, stock) => sum + Number(stock.stockOnHand) * Number(stock.averageCostCup), 0),
      warehouses: new Set(stocks.map((stock) => stock.warehouseId)).size,
      items: new Set(stocks.map((stock) => stock.inventoryItemId)).size,
    };
  }
}
