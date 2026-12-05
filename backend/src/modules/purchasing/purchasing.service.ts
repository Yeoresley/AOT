import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Currency, InventoryMovementType, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CreatePurchaseOrderDto, CreatePurchaseOrderLineDto, ReceivePurchaseOrderDto, SupplierDto } from './purchasing.dto';

const transitions: Record<string, string[]> = {
  DRAFT: ['PENDING_APPROVAL', 'CANCELLED'],
  PENDING_APPROVAL: ['DRAFT', 'APPROVED', 'CANCELLED'],
  APPROVED: ['ISSUED', 'CANCELLED'],
  ISSUED: ['PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'],
  PARTIALLY_RECEIVED: ['RECEIVED'],
  RECEIVED: ['RECONCILED'],
  RECONCILED: [],
  CANCELLED: [],
};

@Injectable()
export class PurchasingService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.purchaseOrder.findMany({ include: { supplier: true, lines: { include: { inventoryItem: true, warehouse: true }, orderBy: { createdAt: 'asc' } } }, orderBy: { orderDate: 'desc' }, take: 200 });
  }

  listSuppliers() {
    return this.prisma.supplier.findMany({ where: { deletedAt: null, isActive: true }, orderBy: { name: 'asc' } });
  }

  async createSupplier(dto: SupplierDto) {
    const name = dto.name.trim();
    if (!name) throw new BadRequestException('El nombre del proveedor es obligatorio');
    try {
      return await this.prisma.supplier.create({
        data: {
          name,
          code: dto.code?.trim() || null,
          supplierType: dto.supplierType || 'BOTH',
          identityCode: dto.identityCode?.trim() || null,
          contactName: dto.contactName?.trim() || null,
          phone: dto.phone?.trim() || null,
          email: dto.email?.trim() || null,
          address: dto.address?.trim() || null,
          paymentTerms: dto.paymentTerms?.trim() || null,
          preferredCurrency: dto.preferredCurrency,
        },
      });
    } catch (error) {
      if (error instanceof Error && error.message.includes('Unique constraint')) throw new ConflictException('El código o identificación del proveedor ya existe');
      throw error;
    }
  }

  async create(dto: CreatePurchaseOrderDto) {
    const supplierName = dto.supplierName.trim();
    if (!supplierName) throw new BadRequestException('El proveedor es obligatorio');
    const orderDate = new Date(dto.orderDate);
    if (Number.isNaN(orderDate.getTime())) throw new BadRequestException('Fecha de compra inválida');
    const poNumber = `OC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const supplier = dto.supplierId ? await this.prisma.supplier.findFirst({ where: { id: dto.supplierId, deletedAt: null, isActive: true } }) : null;
    if (dto.supplierId && !supplier) throw new NotFoundException('Proveedor no encontrado o inactivo');
    return this.prisma.purchaseOrder.create({
      data: { poNumber, supplierName: supplier?.name ?? supplierName, supplierId: supplier?.id, status: 'DRAFT', orderDate, currency: dto.currency, totalAmount: dto.totalAmount },
    });
  }

  async changeStatus(id: string, target: string) {
    const order = await this.prisma.purchaseOrder.findUnique({ where: { id } });
    if (!order) throw new NotFoundException('Orden de compra no encontrada');
    if (!transitions[order.status]?.includes(target)) throw new BadRequestException(`No se puede pasar de ${order.status} a ${target}`);
    return this.prisma.purchaseOrder.update({ where: { id }, data: { status: target } });
  }

  async addLine(purchaseOrderId: string, dto: CreatePurchaseOrderLineDto) {
    const order = await this.prisma.purchaseOrder.findUnique({ where: { id: purchaseOrderId } });
    if (!order) throw new NotFoundException('Orden de compra no encontrada');
    if (!['DRAFT', 'PENDING_APPROVAL'].includes(order.status)) throw new BadRequestException('Solo se puede editar el detalle de una OC en borrador o pendiente de aprobación');
    const description = dto.description.trim();
    if (!description) throw new BadRequestException('La descripción de la línea es obligatoria');
    const currency = dto.currency ?? order.currency;
    if (currency !== order.currency) throw new BadRequestException('La moneda de la línea debe coincidir con la moneda de la OC');
    let inventoryItemId: string | null = dto.inventoryItemId ?? null;
    if (dto.lineType === 'INVENTORY') {
      if (!inventoryItemId) throw new BadRequestException('Selecciona el producto de inventario');
      const item = await this.prisma.inventoryItem.findFirst({ where: { id: inventoryItemId, deletedAt: null } });
      if (!item) throw new NotFoundException('Producto de inventario no encontrado o inactivo');
    } else {
      inventoryItemId = null;
    }
    const line = await this.prisma.purchaseOrderLine.create({
      data: {
        purchaseOrderId,
        inventoryItemId,
        description,
        lineType: dto.lineType,
        quantity: dto.quantity,
        unitMeasure: dto.unitMeasure?.trim() || 'unidad',
        unitPrice: dto.unitPrice,
        currency,
        warehouseId: dto.warehouseId || null,
        notes: dto.notes?.trim() || null,
      },
      include: { inventoryItem: true, warehouse: true },
    });
    await this.refreshTotal(purchaseOrderId);
    return line;
  }

  async receive(purchaseOrderId: string, dto: ReceivePurchaseOrderDto) {
    const order = await this.prisma.purchaseOrder.findUnique({ where: { id: purchaseOrderId }, include: { lines: true } });
    if (!order) throw new NotFoundException('Orden de compra no encontrada');
    if (!['ISSUED', 'PARTIALLY_RECEIVED'].includes(order.status)) throw new BadRequestException('La OC debe estar emitida para registrar recepción');
    if (!dto.lines.length) throw new BadRequestException('Agrega al menos una línea a recibir');
    const receivedAt = new Date(dto.receivedAt);
    if (Number.isNaN(receivedAt.getTime())) throw new BadRequestException('Fecha de recepción inválida');
    return this.prisma.$transaction(async (tx) => {
      for (const input of dto.lines) {
        const line = order.lines.find((candidate) => candidate.id === input.lineId);
        if (!line) throw new NotFoundException('Línea de OC no encontrada');
        const remaining = Number(line.quantity) - Number(line.receivedQuantity);
        if (input.quantity > remaining + 0.000001) throw new BadRequestException(`La recepción supera el pendiente de ${line.description} (${remaining})`);
        if (line.lineType === 'INVENTORY') {
          if (!line.inventoryItemId) throw new BadRequestException('La línea de inventario no tiene producto asociado');
          const warehouseId = input.warehouseId ?? line.warehouseId;
          if (!warehouseId) throw new BadRequestException(`Selecciona el almacén de recepción para ${line.description}`);
          const warehouse = await tx.warehouse.findFirst({ where: { id: warehouseId, deletedAt: null } });
          if (!warehouse) throw new NotFoundException('Almacén de recepción no encontrado o inactivo');
          const current = await tx.inventoryStock.findUnique({ where: { inventoryItemId_warehouseId: { inventoryItemId: line.inventoryItemId, warehouseId } } });
          const currentQuantity = Number(current?.stockOnHand ?? 0);
          const totalQuantity = currentQuantity + input.quantity;
          const unitCostUsd = line.currency === Currency.USD ? Number(line.unitPrice) : 0;
          const unitCostCup = line.currency === Currency.CUP ? Number(line.unitPrice) : 0;
          const averageCostUsd = totalQuantity > 0 ? (currentQuantity * Number(current?.averageCostUsd ?? 0) + input.quantity * unitCostUsd) / totalQuantity : unitCostUsd;
          const averageCostCup = totalQuantity > 0 ? (currentQuantity * Number(current?.averageCostCup ?? 0) + input.quantity * unitCostCup) / totalQuantity : unitCostCup;
          const stock = await tx.inventoryStock.upsert({
            where: { inventoryItemId_warehouseId: { inventoryItemId: line.inventoryItemId, warehouseId } },
            create: { inventoryItemId: line.inventoryItemId, warehouseId, stockOnHand: input.quantity, averageCostUsd: unitCostUsd, averageCostCup: unitCostCup },
            update: { stockOnHand: totalQuantity, averageCostUsd, averageCostCup },
          });
          await tx.inventoryMovement.create({ data: { inventoryItemId: line.inventoryItemId, warehouseId, inventoryStockId: stock.id, type: InventoryMovementType.IN, quantity: input.quantity, unitCostUsd, unitCostCup, reference: dto.reference?.trim() || order.poNumber, notes: dto.notes?.trim() || null, reason: 'RECEPCION_OC' } });
        }
        await tx.purchaseOrderLine.update({ where: { id: line.id }, data: { receivedQuantity: { increment: input.quantity } } });
      }
      const updatedLines = await tx.purchaseOrderLine.findMany({ where: { purchaseOrderId } });
      const complete = updatedLines.every((line) => Number(line.receivedQuantity) >= Number(line.quantity) - 0.000001);
      return tx.purchaseOrder.update({ where: { id: purchaseOrderId }, data: { status: complete ? 'RECEIVED' : 'PARTIALLY_RECEIVED' }, include: { lines: true } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  private async refreshTotal(purchaseOrderId: string) {
    const lines = await this.prisma.purchaseOrderLine.findMany({ where: { purchaseOrderId } });
    const total = lines.reduce((sum, line) => sum + Number(line.quantity) * Number(line.unitPrice), 0);
    return this.prisma.purchaseOrder.update({ where: { id: purchaseOrderId }, data: { totalAmount: total } });
  }
}
