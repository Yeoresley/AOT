import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreatePortalUserDto, PortalLoginDto } from './external-portal.dto';
import { ExternalPortalService } from './external-portal.service';
import { PortalAuthGuard, PortalRequest } from './portal-auth.guard';

@Controller('external-portal')
export class ExternalPortalController {
  constructor(private readonly portal: ExternalPortalService) {}

  @Get('health')
  health() {
    return {
      module: 'external-portal',
      status: 'ready',
      capabilities: ['customer-login', 'customer-tracking', 'client-isolation'],
    };
  }

  @Post('login')
  login(@Body() dto: PortalLoginDto) { return this.portal.login(dto); }

  @Post('users')
  @UseGuards(JwtAuthGuard)
  createUser(@Body() dto: CreatePortalUserDto, @Req() request: AuthenticatedRequest) { return this.portal.createUser(dto, request.user.username); }

  @Get('work-orders/:folio')
  @UseGuards(PortalAuthGuard)
  status(@Param('folio') folio: string, @Req() request: PortalRequest) { return this.portal.status(folio, request.portalUser.sub, request.portalUser.clientId); }
}
