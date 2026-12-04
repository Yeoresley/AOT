import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export const WORK_ORDER_STATUSES = [
  'OPEN',
  'RECEIVED',
  'DIAGNOSIS',
  'ESTIMATE_PENDING',
  'AUTHORIZED',
  'WAITING_PARTS',
  'IN_PROGRESS',
  'QUALITY_CHECK',
  'READY_FOR_DELIVERY',
  'DELIVERED',
  'PENDING_CLOSURE',
  'CLOSED',
  'CANCELED',
] as const;

export class TransitionWorkOrderDto {
  @IsIn(WORK_ORDER_STATUSES)
  status!: (typeof WORK_ORDER_STATUSES)[number];

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  authorizationRef?: string;
}
