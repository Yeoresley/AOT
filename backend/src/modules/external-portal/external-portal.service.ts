import { BadRequestException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../database/prisma.service';
import { CreatePortalUserDto, PortalLoginDto } from './external-portal.dto';
import { PortalClaims } from './portal-auth.guard';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class ExternalPortalService {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService, private readonly config: ConfigService) {}

  async login(dto: PortalLoginDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.externalPortalUser.findUnique({ where: { email } });
    if (!user || !user.isActive || !(await bcrypt.compare(dto.password, user.passwordHash))) throw new UnauthorizedException('Credenciales del portal inválidas');
    const claims: PortalClaims = { sub: user.id, clientId: user.clientId, email: user.email, portal: true };
    const accessToken = await this.jwt.signAsync(claims, { expiresIn: '30m' });
    await this.prisma.externalPortalUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    return { accessToken, user: { email: user.email, clientId: user.clientId } };
  }

  async createUser(dto: CreatePortalUserDto, actorUsername: string) {
    const actor = await this.prisma.user.findUnique({ where: { username: actorUsername }, include: { roles: { include: { role: true } } } });
    if (!actor?.isActive || !actor.roles.some((item) => item.role.code === 'ADMIN')) throw new ForbiddenException('Se requiere rol ADMIN');
    const email = dto.email.trim().toLowerCase();
    const client = await this.prisma.client.findUnique({ where: { id: dto.clientId } });
    if (!client || client.deletedAt) throw new NotFoundException('Cliente no encontrado');
    const passwordHash = await bcrypt.hash(dto.password, 12);
    try {
      return await this.prisma.externalPortalUser.create({ data: { clientId: client.id, email, passwordHash }, select: { id: true, clientId: true, email: true, isActive: true, createdAt: true } });
    } catch (error) {
      if (error instanceof Error && error.message.includes('Unique constraint')) throw new BadRequestException('El correo ya está registrado');
      throw error;
    }
  }

  async status(folio: string, userId: string, clientId: string) {
    const portalUser = await this.prisma.externalPortalUser.findFirst({ where: { id: userId, clientId, isActive: true } });
    if (!portalUser) throw new UnauthorizedException('Usuario del portal inactivo');
    const order = await this.prisma.workOrder.findFirst({
      where: { folio: folio.trim(), clientId, deletedAt: null },
      select: {
        folio: true,
        status: true,
        receivedAt: true,
        deliveredAt: true,
        requestedActivity: true,
        vehicle: { select: { plate: true, brand: true, model: true } },
        establishment: { select: { name: true } },
        statusHistory: { select: { toStatus: true, changedAt: true }, orderBy: { changedAt: 'asc' } },
      },
    });
    if (!order) throw new NotFoundException('Orden no encontrada');
    return order;
  }
}
