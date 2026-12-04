import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApprovalRequestStatus } from '@prisma/client';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ApprovalsService } from './approvals.service';
import { CreateApprovalFlowDto, CreateApprovalRequestDto, DecideApprovalDto } from './approvals.dto';

@Controller('approvals')
@UseGuards(JwtAuthGuard)
export class ApprovalsController {
  constructor(private readonly approvals: ApprovalsService) {}

  @Get('health')
  health() {
    return {
      module: 'approvals',
      status: 'ready',
      capabilities: ['workflow-rules', 'approval-levels', 'decision-audit-trail'],
    };
  }

  @Get('flows')
  listFlows() { return this.approvals.listFlows(); }

  @Post('flows')
  createFlow(@Body() dto: CreateApprovalFlowDto, @Req() request: AuthenticatedRequest) { return this.approvals.createFlow(dto, request.user.username); }

  @Get('requests')
  listRequests(@Query('status') status?: ApprovalRequestStatus) { return this.approvals.listRequests(status); }

  @Post('requests')
  createRequest(@Body() dto: CreateApprovalRequestDto, @Req() request: AuthenticatedRequest) { return this.approvals.createRequest(dto, request.user.username); }

  @Post('requests/:id/decision')
  decide(@Param('id') id: string, @Body() dto: DecideApprovalDto, @Req() request: AuthenticatedRequest) { return this.approvals.decide(id, dto, request.user.username); }
}
