import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreatePurchaseOrderDto } from './purchasing.dto';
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
}
