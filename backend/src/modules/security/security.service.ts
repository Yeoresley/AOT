import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class SecurityService {
  constructor(private readonly prisma: PrismaService) {}

  async summary() {
    const [activeUsers, roles, permissions, recentAudit] = await Promise.all([
      this.prisma.user.count({ where: { isActive: true } }),
      this.prisma.role.count(),
      this.prisma.permission.count(),
      this.prisma.auditLog.count({ where: { createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } } }),
    ]);
    return { activeUsers, roles, permissions, recentAudit };
  }

  users() {
    return this.prisma.user.findMany({
      select: { id: true, username: true, fullName: true, isActive: true, createdAt: true, roles: { select: { role: { select: { code: true, name: true } } } } },
      orderBy: { fullName: 'asc' },
    });
  }

  audit() {
    return this.prisma.auditLog.findMany({
      select: { id: true, action: true, entity: true, entityId: true, payload: true, createdAt: true, user: { select: { username: true, fullName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}
