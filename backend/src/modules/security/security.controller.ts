import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SecurityService } from './security.service';

@Controller('security')
@UseGuards(JwtAuthGuard)
export class SecurityController {
  constructor(private readonly security: SecurityService) {}

  @Get('summary') summary() { return this.security.summary(); }
  @Get('users') users() { return this.security.users(); }
  @Get('audit') audit() { return this.security.audit(); }
}
