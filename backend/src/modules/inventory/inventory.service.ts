import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InventoryMovementType, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CreateReconciliationDto, InventoryTransferDto, ReconciliationLineDto } from './inventory.dto';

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

  listTransfers() {
    return this.prisma.inventoryTransfer.findMany({
      include: {
        inventoryItem: { select: { sku: true, description: true, unitMeasure: true, tkcCode: true, versatCode: true } },
        fromWarehouse: { select: { code: true, name: true, tkcCode: true, versatCode: true } },
        toWarehouse: { select: { code: true, name: true, tkcCode: true, versatCode: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async transfer(dto: InventoryTransferDto, userId: string) {
    if (dto.fromWarehouseId === dto.toWarehouseId) throw new BadRequestException('El almacén origen y destino deben ser diferentes');
    const item = await this.prisma.inventoryItem.findFirst({ where: { id: dto.inventoryItemId, deletedAt: null } });
    if (!item) throw new NotFoundException('Insumo no encontrado');
    const [fromWarehouse, toWarehouse] = await Promise.all([
      this.prisma.warehouse.findFirst({ where: { id: dto.fromWarehouseId, deletedAt: null } }),
      this.prisma.warehouse.findFirst({ where: { id: dto.toWarehouseId, deletedAt: null } }),
    ]);
    if (!fromWarehouse || !toWarehouse) throw new NotFoundException('Almacén de origen o destino no encontrado');

    const result = await this.prisma.$transaction(async (tx) => {
      const source = await tx.inventoryStock.findUnique({ where: { inventoryItemId_warehouseId: { inventoryItemId: item.id, warehouseId: fromWarehouse.id } } });
      const sourceQuantity = Number(source?.stockOnHand ?? 0);
      if (!source || sourceQuantity < dto.quantity) throw new BadRequestException('La transferencia supera las existencias del almacén origen');
      const unitCostUsd = Number(source.averageCostUsd);
      const unitCostCup = Number(source.averageCostCup);
      const transferNumber = `TR-${new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14)}-${Math.floor(Math.random() * 9000 + 1000)}`;
      const transfer = await tx.inventoryTransfer.create({
        data: {
          transferNumber,
          inventoryItemId: item.id,
          fromWarehouseId: fromWarehouse.id,
          toWarehouseId: toWarehouse.id,
          quantity: dto.quantity,
          unitCostUsd,
          unitCostCup,
          reference: dto.reference?.trim() || null,
          notes: dto.notes?.trim() || null,
          createdById: userId,
        },
      });
      const destination = await tx.inventoryStock.findUnique({ where: { inventoryItemId_warehouseId: { inventoryItemId: item.id, warehouseId: toWarehouse.id } } });
      const destinationQuantity = Number(destination?.stockOnHand ?? 0);
      const destinationTotal = destinationQuantity + dto.quantity;
      const destinationCostUsd = destinationTotal > 0
        ? (destinationQuantity * Number(destination?.averageCostUsd ?? unitCostUsd) + dto.quantity * unitCostUsd) / destinationTotal
        : unitCostUsd;
      const destinationCostCup = destinationTotal > 0
        ? (destinationQuantity * Number(destination?.averageCostCup ?? unitCostCup) + dto.quantity * unitCostCup) / destinationTotal
        : unitCostCup;
      const sourceStock = await tx.inventoryStock.update({ where: { id: source.id }, data: { stockOnHand: sourceQuantity - dto.quantity } });
      const destinationStock = await tx.inventoryStock.upsert({
        where: { inventoryItemId_warehouseId: { inventoryItemId: item.id, warehouseId: toWarehouse.id } },
        create: { inventoryItemId: item.id, warehouseId: toWarehouse.id, stockOnHand: dto.quantity, averageCostUsd: unitCostUsd, averageCostCup: unitCostCup },
        update: { stockOnHand: destinationTotal, averageCostUsd: destinationCostUsd, averageCostCup: destinationCostCup },
      });
      await tx.inventoryMovement.createMany({
        data: [
          { inventoryItemId: item.id, warehouseId: fromWarehouse.id, inventoryStockId: sourceStock.id, transferId: transfer.id, type: InventoryMovementType.OUT, quantity: dto.quantity, unitCostUsd, unitCostCup, reference: transferNumber, notes: dto.notes?.trim() || null, reason: 'TRANSFERENCIA' },
          { inventoryItemId: item.id, warehouseId: toWarehouse.id, inventoryStockId: destinationStock.id, transferId: transfer.id, type: InventoryMovementType.IN, quantity: dto.quantity, unitCostUsd, unitCostCup, reference: transferNumber, notes: dto.notes?.trim() || null, reason: 'TRANSFERENCIA' },
        ],
      });
      await tx.auditLog.create({ data: { userId, action: 'INVENTORY_TRANSFER_CREATED', entity: 'INVENTORY_TRANSFER', entityId: transfer.id, payload: { transferNumber, itemId: item.id, fromWarehouseId: fromWarehouse.id, toWarehouseId: toWarehouse.id, quantity: dto.quantity } } });
      return { transfer, sourceStock, destinationStock };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return result;
  }

  async listReconciliations() {
    const rows = await this.prisma.inventoryReconciliation.findMany({
      include: { lines: { include: { inventoryItem: { select: { sku: true, description: true, tkcCode: true, versatCode: true } }, warehouse: { select: { name: true, code: true, tkcCode: true, versatCode: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map((row) => ({
      ...row,
      lineCount: row.lines.length,
      differenceUnits: row.lines.reduce((sum, line) => sum + Number(line.difference), 0),
      mismatchLines: row.lines.filter((line) => Number(line.difference) !== 0).length,
    }));
  }

  async createReconciliation(dto: CreateReconciliationDto, userId: string) {
    if (!dto.lines.length) throw new BadRequestException('La conciliación debe contener al menos una línea');
    const periodFrom = this.dateOnly(dto.periodFrom);
    const periodTo = this.dateOnly(dto.periodTo);
    if (periodFrom > periodTo) throw new BadRequestException('El período de conciliación es inválido');
    const resolved = [] as Array<{ input: ReconciliationLineDto; inventoryItemId: string; warehouseId: string; aotQuantity: number }>;
    for (const line of dto.lines) {
      const item = await this.resolveItem(line);
      const warehouse = await this.resolveWarehouse(line);
      if (!item) throw new BadRequestException(`No se encontró el producto de conciliación ${line.externalCode ?? line.aotCode ?? line.tkcCode ?? line.versatCode ?? ''}`);
      if (!warehouse) throw new BadRequestException(`No se encontró el almacén de conciliación ${line.warehouseName ?? line.warehouseCode ?? ''}`);
      const stock = await this.prisma.inventoryStock.findUnique({ where: { inventoryItemId_warehouseId: { inventoryItemId: item.id, warehouseId: warehouse.id } } });
      resolved.push({ input: line, inventoryItemId: item.id, warehouseId: warehouse.id, aotQuantity: Number(stock?.stockOnHand ?? 0) });
    }
    return this.prisma.inventoryReconciliation.create({
      data: {
        sourceSystem: dto.sourceSystem,
        periodFrom,
        periodTo,
        status: 'REVIEW',
        notes: dto.notes?.trim() || null,
        createdById: userId,
        lines: {
          create: resolved.map((line) => ({
            inventoryItemId: line.inventoryItemId,
            warehouseId: line.warehouseId,
            externalCode: line.input.externalCode?.trim() || null,
            externalQuantity: line.input.externalQuantity,
            aotQuantity: line.aotQuantity,
            difference: line.input.externalQuantity - line.aotQuantity,
            note: line.input.note?.trim() || null,
          })),
        },
      },
      include: { lines: true },
    });
  }

  private resolveItem(line: ReconciliationLineDto) {
    const candidates = [line.inventoryItemId ? { id: line.inventoryItemId } : undefined, line.aotCode ? { sku: line.aotCode } : undefined, line.tkcCode ? { tkcCode: line.tkcCode } : undefined, line.versatCode ? { versatCode: line.versatCode } : undefined].filter(Boolean) as Prisma.InventoryItemWhereInput[];
    if (!candidates.length) return Promise.resolve(null);
    return this.prisma.inventoryItem.findFirst({ where: { deletedAt: null, OR: candidates } });
  }

  private resolveWarehouse(line: ReconciliationLineDto) {
    const candidates = [line.warehouseId ? { id: line.warehouseId } : undefined, line.warehouseCode ? { code: line.warehouseCode } : undefined, line.warehouseCode ? { tkcCode: line.warehouseCode } : undefined, line.warehouseCode ? { versatCode: line.warehouseCode } : undefined, line.warehouseName ? { name: line.warehouseName } : undefined].filter(Boolean) as Prisma.WarehouseWhereInput[];
    if (!candidates.length) return Promise.resolve(null);
    return this.prisma.warehouse.findFirst({ where: { deletedAt: null, OR: candidates } });
  }

  private dateOnly(value: string) {
    const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime())) throw new BadRequestException('Fecha de conciliación inválida');
    return date;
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
