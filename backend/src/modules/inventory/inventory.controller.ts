import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { InventoryService } from './inventory.service';
import { CreateReconciliationDto, InventoryTransferDto } from './inventory.dto';

@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get('health')
  health() {
    return {
      module: 'inventory',
      status: 'ready',
      capabilities: ['stock-balance', 'kardex'],
    };
  }

  @Get('stocks')
  @UseGuards(JwtAuthGuard)
  listStocks(@Query('warehouseId') warehouseId?: string, @Query('inventoryItemId') inventoryItemId?: string) {
    return this.inventory.listStocks({ warehouseId, inventoryItemId });
  }

  @Get('movements')
  @UseGuards(JwtAuthGuard)
  listMovements(@Query('warehouseId') warehouseId?: string, @Query('inventoryItemId') inventoryItemId?: string) {
    return this.inventory.listMovements({ warehouseId, inventoryItemId });
  }

  @Get('summary')
  @UseGuards(JwtAuthGuard)
  summary() {
    return this.inventory.summary();
  }

  @Get('transfers')
  @UseGuards(JwtAuthGuard)
  listTransfers() {
    return this.inventory.listTransfers();
  }

  @Post('transfers')
  @UseGuards(JwtAuthGuard)
  transfer(@Body() dto: InventoryTransferDto, @Req() request: AuthenticatedRequest) {
    return this.inventory.transfer(dto, request.user.sub);
  }

  @Get('reconciliations')
  @UseGuards(JwtAuthGuard)
  listReconciliations() {
    return this.inventory.listReconciliations();
  }

  @Post('reconciliations')
  @UseGuards(JwtAuthGuard)
  createReconciliation(@Body() dto: CreateReconciliationDto, @Req() request: AuthenticatedRequest) {
    return this.inventory.createReconciliation(dto, request.user.sub);
  }
}
