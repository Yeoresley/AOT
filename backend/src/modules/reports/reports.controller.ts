import { Controller, Get, Param, Query, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ReportsService } from './reports.service';

@Controller('reports')
@UseGuards(JwtAuthGuard)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get(':kind')
  async get(@Param('kind') kind: string, @Query('from') from: string | undefined, @Query('to') to: string | undefined, @Query('status') status: string | undefined, @Query('format') format: string | undefined, @Res() response: Response) {
    const result = await this.reports.generate(kind, { from, to, status }, format === 'xlsx' || format === 'pdf' ? format : 'json');
    if (result.format === 'json') return response.json(result.data);
    response.setHeader('Content-Type', result.contentType);
    response.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    return response.send(result.buffer);
  }
}
