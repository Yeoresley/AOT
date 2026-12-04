import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class CreateWorkOrderDto {
  @IsOptional()
  @IsIn(['LOW', 'NORMAL', 'HIGH', 'URGENT'])
  priority?: string;

  @IsString()
  @IsNotEmpty()
  establishmentId!: string;

  @IsString()
  @IsNotEmpty()
  clientId!: string;

  @IsString()
  @IsNotEmpty()
  vehicleId!: string;

  @IsString()
  @IsNotEmpty()
  deliveredBy!: string;

  @IsString()
  @IsNotEmpty()
  receivedBy!: string;

  @IsDateString()
  receivedAt!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  odometerIn?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  fuelLevelPct?: number;

  @IsOptional()
  @IsString()
  intakeNotes?: string;

  @IsString()
  @IsNotEmpty()
  requestedActivity!: string;

  @IsString()
  vehicleConditionNotes!: string;

  @IsString()
  visibleIncidents!: string;

  @IsString()
  initialTraceability!: string;
}
