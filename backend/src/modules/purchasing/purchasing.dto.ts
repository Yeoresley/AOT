import { IsDateString, IsEmail, IsEnum, IsIn, IsNumber, IsOptional, IsString, Min } from 'class-validator';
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
