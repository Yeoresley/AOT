import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../../database/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { ExternalPortalController } from './external-portal.controller';
import { ExternalPortalService } from './external-portal.service';
import { PortalAuthGuard } from './portal-auth.guard';

@Module({
  imports: [PrismaModule, AuthModule, ConfigModule],
  controllers: [ExternalPortalController],
  providers: [ExternalPortalService, PortalAuthGuard],
})
export class ExternalPortalModule {}
