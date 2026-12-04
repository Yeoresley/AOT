import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreatePurchaseOrderDto } from './purchasing.dto';

@Injectable()
export class PurchasingService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.purchaseOrder.findMany({ orderBy: { orderDate: 'desc' }, take: 200 });
  }

  async create(dto: CreatePurchaseOrderDto) {
    const supplierName = dto.supplierName.trim();
    if (!supplierName) throw new BadRequestException('El proveedor es obligatorio');
    const orderDate = new Date(dto.orderDate);
    if (Number.isNaN(orderDate.getTime())) throw new BadRequestException('Fecha de compra inválida');
    const poNumber = `OC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    return this.prisma.purchaseOrder.create({
      data: { poNumber, supplierName, status: dto.status?.trim() || 'DRAFT', orderDate, currency: dto.currency, totalAmount: dto.totalAmount },
    });
  }
}
