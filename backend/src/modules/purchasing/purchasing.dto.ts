import { Type } from 'class-transformer';
import { IsArray, IsDateString, IsEmail, IsEnum, IsIn, IsNumber, IsOptional, IsString, Min, ValidateNested } from 'class-validator';
import { Currency } from '@prisma/client';

export class CreatePurchaseOrderDto {
  @IsString()
  supplierName!: string;

  @IsDateString()
  orderDate!: string;

  @IsEnum(Currency)
  currency!: Currency;

  @IsNumber()
  @Min(0)
  totalAmount!: number;

  @IsOptional()
  @IsString()
  supplierId?: string;
}

export class PurchaseOrderStatusDto {
  @IsString()
  @IsIn(['PENDING_APPROVAL', 'APPROVED', 'ISSUED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'RECONCILED', 'CANCELLED'])
  status!: string;
}

export class SupplierDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  @IsIn(['INSUMOS', 'SERVICIOS', 'BOTH'])
  supplierType?: string;

  @IsOptional()
  @IsString()
  identityCode?: string;

  @IsOptional()
  @IsString()
  contactName?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  paymentTerms?: string;

  @IsOptional()
  @IsEnum(Currency)
  preferredCurrency?: Currency;
}

export class CreatePurchaseOrderLineDto {
  @IsIn(['INVENTORY', 'SERVICE'])
  lineType!: string;

  @IsOptional()
  @IsString()
  inventoryItemId?: string;

  @IsString()
  description!: string;

  @IsNumber()
  @Min(0.001)
  quantity!: number;

  @IsOptional()
  @IsString()
  unitMeasure?: string;

  @IsNumber()
  @Min(0)
  unitPrice!: number;

  @IsOptional()
  @IsEnum(Currency)
  currency?: Currency;

  @IsOptional()
  @IsString()
  warehouseId?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ReceivePurchaseOrderLineDto {
  @IsString()
  lineId!: string;

  @IsNumber()
  @Min(0.001)
  quantity!: number;

  @IsOptional()
  @IsString()
  warehouseId?: string;
}

export class ReceivePurchaseOrderDto {
  @IsDateString()
  receivedAt!: string;

  @IsOptional()
  @IsString()
  reference?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReceivePurchaseOrderLineDto)
  lines!: ReceivePurchaseOrderLineDto[];
}
