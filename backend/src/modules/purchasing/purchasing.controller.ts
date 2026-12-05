import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreatePurchaseOrderDto, CreatePurchaseOrderLineDto, PurchaseOrderStatusDto, ReceivePurchaseOrderDto, SupplierDto } from './purchasing.dto';
import { PurchasingService } from './purchasing.service';

@Controller('purchasing')
export class PurchasingController {
  constructor(private readonly purchasing: PurchasingService) {}

  @Get('health')
  health() {
    return {
      module: 'purchasing',
      status: 'ready',
      capabilities: ['purchase-orders'],
    };
  }

  @Get('purchase-orders')
  @UseGuards(JwtAuthGuard)
  list() {
    return this.purchasing.list();
  }

  @Post('purchase-orders')
  @UseGuards(JwtAuthGuard)
  create(@Body() dto: CreatePurchaseOrderDto) {
    return this.purchasing.create(dto);
  }

  @Patch('purchase-orders/:id/status')
  @UseGuards(JwtAuthGuard)
  changeStatus(@Param('id') id: string, @Body() dto: PurchaseOrderStatusDto) {
    return this.purchasing.changeStatus(id, dto.status);
  }

  @Post('purchase-orders/:id/lines')
  @UseGuards(JwtAuthGuard)
  addLine(@Param('id') id: string, @Body() dto: CreatePurchaseOrderLineDto) {
    return this.purchasing.addLine(id, dto);
  }

  @Post('purchase-orders/:id/receive')
  @UseGuards(JwtAuthGuard)
  receive(@Param('id') id: string, @Body() dto: ReceivePurchaseOrderDto) {
    return this.purchasing.receive(id, dto);
  }

  @Get('suppliers')
  @UseGuards(JwtAuthGuard)
  listSuppliers() {
    return this.purchasing.listSuppliers();
  }

  @Post('suppliers')
  @UseGuards(JwtAuthGuard)
  createSupplier(@Body() dto: SupplierDto) {
    return this.purchasing.createSupplier(dto);
  }
}
