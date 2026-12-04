import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, ValidateNested, Min } from 'class-validator';

export class ApprovalLevelDto {
  @IsInt()
  @Min(1)
  levelOrder!: number;

  @IsString()
  @IsNotEmpty()
  roleCode!: string;

  @IsOptional()
  @IsBoolean()
  required?: boolean;
}

export class CreateApprovalFlowDto {
  @IsString()
  @IsNotEmpty()
  flowCode!: string;

  @IsString()
  @IsNotEmpty()
  flowName!: string;

  @IsString()
  @IsNotEmpty()
  targetEntity!: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ApprovalLevelDto)
  levels!: ApprovalLevelDto[];
}

export class CreateApprovalRequestDto {
  @IsString()
  @IsNotEmpty()
  flowCode!: string;

  @IsString()
  @IsNotEmpty()
  targetEntity!: string;

  @IsString()
  @IsNotEmpty()
  targetId!: string;

  @IsOptional()
  @IsString()
  requestNote?: string;
}

export class DecideApprovalDto {
  @IsIn(['APPROVED', 'REJECTED'])
  decision!: 'APPROVED' | 'REJECTED';

  @IsOptional()
  @IsString()
  notes?: string;
}
