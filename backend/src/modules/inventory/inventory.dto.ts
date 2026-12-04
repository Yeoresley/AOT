import { Type } from 'class-transformer';
import { IsArray, IsDateString, IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, ValidateNested, Min } from 'class-validator';

export class InventoryTransferDto {
  @IsString()
  @IsNotEmpty()
  inventoryItemId!: string;

  @IsString()
  @IsNotEmpty()
  fromWarehouseId!: string;

  @IsString()
  @IsNotEmpty()
  toWarehouseId!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  quantity!: number;

  @IsOptional()
  @IsString()
  reference?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ReconciliationLineDto {
  @IsOptional()
  @IsString()
  inventoryItemId?: string;

  @IsOptional()
  @IsString()
  aotCode?: string;

  @IsOptional()
  @IsString()
  tkcCode?: string;

  @IsOptional()
  @IsString()
  versatCode?: string;

  @IsOptional()
  @IsString()
  warehouseId?: string;

  @IsOptional()
  @IsString()
  warehouseCode?: string;

  @IsOptional()
  @IsString()
  warehouseName?: string;

  @IsOptional()
  @IsString()
  externalCode?: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  externalQuantity!: number;

  @IsOptional()
  @IsString()
  note?: string;
}

export class CreateReconciliationDto {
  @IsIn(['TKC', 'VERSAT'])
  sourceSystem!: 'TKC' | 'VERSAT';

  @IsDateString()
  periodFrom!: string;

  @IsDateString()
  periodTo!: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReconciliationLineDto)
  lines!: ReconciliationLineDto[];
}
