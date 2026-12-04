import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { InventoryService } from './inventory.service';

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
}
