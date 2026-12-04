import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AnalyticsService } from './analytics.service';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('health')
  health() {
    return {
      module: 'analytics',
      status: 'ready',
      capabilities: ['executive-kpis'],
    };
  }

  @Get('overview')
  @UseGuards(JwtAuthGuard)
  overview() {
    return this.analytics.overview();
  }
}
