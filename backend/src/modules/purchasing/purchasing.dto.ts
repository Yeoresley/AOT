import { IsDateString, IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Currency } from '@prisma/client';

export class CreatePurchaseOrderDto {
  @IsString()
  supplierName!: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsDateString()
  orderDate!: string;

  @IsEnum(Currency)
  currency!: Currency;

  @IsNumber()
  @Min(0)
  totalAmount!: number;
}
