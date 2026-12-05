import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreatePurchaseOrderDto, SupplierDto } from './purchasing.dto';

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
    return this.prisma.purchaseOrder.findMany({ include: { supplier: true }, orderBy: { orderDate: 'desc' }, take: 200 });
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
}
