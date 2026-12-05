import { Body, Controller, Get, Param, Post, Query, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { BillingService } from './billing.service';
import { IssueInvoicesDto } from './billing.dto';

@Controller('billing')
@UseGuards(JwtAuthGuard)
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get('invoices')
  listInvoices() {
    return this.billing.listInvoices();
  }

  @Get('ready-to-invoice')
  listReadyToInvoice() {
    return this.billing.listReadyToInvoice();
  }

  @Get('invoices/:id/export')
  async exportInvoice(@Param('id') id: string, @Query('format') format: string | undefined, @Res() response: Response) {
    const result = await this.billing.exportInvoice(id, format === 'xlsx' ? 'xlsx' : 'pdf');
    response.setHeader('Content-Type', result.contentType);
    response.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    return response.send(result.buffer);
  }

  @Post('work-orders/:workOrderId/issue')
  issueInvoices(@Param('workOrderId') workOrderId: string, @Body() dto: IssueInvoicesDto) {
    return this.billing.issueInvoices(workOrderId, dto);
  }
}
