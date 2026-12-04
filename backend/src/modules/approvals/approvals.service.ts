import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ApprovalDecisionType, ApprovalRequestStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CreateApprovalFlowDto, CreateApprovalRequestDto, DecideApprovalDto } from './approvals.dto';

@Injectable()
export class ApprovalsService {
  constructor(private readonly prisma: PrismaService) {}

  listFlows() {
    return this.prisma.approvalFlow.findMany({ include: { levels: { orderBy: { levelOrder: 'asc' } } }, orderBy: { flowName: 'asc' } });
  }

  async createFlow(dto: CreateApprovalFlowDto, actorUsername: string) {
    await this.ensureAdmin(actorUsername);
    const flowCode = dto.flowCode.trim().toUpperCase();
    const flowName = dto.flowName.trim();
    const targetEntity = dto.targetEntity.trim().toUpperCase();
    if (!flowCode || !flowName || !targetEntity || !dto.levels.length) throw new BadRequestException('El flujo y al menos un nivel son obligatorios');
    const orders = dto.levels.map((level) => level.levelOrder);
    if (new Set(orders).size !== orders.length) throw new BadRequestException('Los niveles no pueden repetirse');
    return this.prisma.approvalFlow.create({
      data: {
        flowCode,
        flowName,
        targetEntity,
        isActive: dto.isActive ?? true,
        levels: { create: dto.levels.map((level) => ({ levelOrder: level.levelOrder, roleCode: level.roleCode.trim().toUpperCase(), required: level.required ?? true })) },
      },
      include: { levels: { orderBy: { levelOrder: 'asc' } } },
    });
  }

  listRequests(status?: ApprovalRequestStatus) {
    return this.prisma.approvalRequest.findMany({
      where: status ? { status } : undefined,
      include: { approvalFlow: { include: { levels: { orderBy: { levelOrder: 'asc' } } } }, decisions: { orderBy: { levelOrder: 'asc' } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async createRequest(dto: CreateApprovalRequestDto, requestedBy: string) {
    const flowCode = dto.flowCode.trim().toUpperCase();
    const targetEntity = dto.targetEntity.trim().toUpperCase();
    const flow = await this.prisma.approvalFlow.findUnique({ where: { flowCode }, include: { levels: true } });
    if (!flow || !flow.isActive || flow.targetEntity !== targetEntity) throw new NotFoundException('Flujo de aprobación no encontrado o inactivo');
    const requiredLevels = flow.levels.filter((level) => level.required).sort((a, b) => a.levelOrder - b.levelOrder);
    if (!requiredLevels.length) throw new BadRequestException('El flujo no tiene niveles obligatorios');
    const duplicate = await this.prisma.approvalRequest.findFirst({ where: { approvalFlowId: flow.id, targetEntity, targetId: dto.targetId.trim(), status: ApprovalRequestStatus.PENDING } });
    if (duplicate) throw new BadRequestException('Ya existe una aprobación pendiente para este objetivo');
    return this.prisma.approvalRequest.create({
      data: { approvalFlowId: flow.id, targetEntity, targetId: dto.targetId.trim(), requestedBy, currentLevel: requiredLevels[0].levelOrder, requestNote: dto.requestNote?.trim() || null },
      include: { approvalFlow: { include: { levels: { orderBy: { levelOrder: 'asc' } } } }, decisions: true },
    });
  }

  async decide(requestId: string, dto: DecideApprovalDto, decidedBy: string) {
    const actor = await this.prisma.user.findUnique({ where: { username: decidedBy }, include: { roles: { include: { role: true } } } });
    if (!actor || !actor.isActive) throw new ForbiddenException('Usuario no habilitado para aprobar');
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.approvalRequest.findUnique({ where: { id: requestId }, include: { approvalFlow: { include: { levels: true } }, decisions: true } });
      if (!request) throw new NotFoundException('Solicitud de aprobación no encontrada');
      if (request.status !== ApprovalRequestStatus.PENDING) throw new BadRequestException('La solicitud ya fue resuelta');
      const level = request.approvalFlow.levels.find((item) => item.levelOrder === request.currentLevel && item.required);
      if (!level) throw new BadRequestException('El nivel actual del flujo no es válido');
      const roles = actor.roles.map((item) => item.role.code);
      if (!roles.includes('ADMIN') && !roles.includes(level.roleCode)) throw new ForbiddenException('El usuario no tiene el rol del nivel actual');
      if (request.decisions.some((decision) => decision.levelOrder === level.levelOrder)) throw new BadRequestException('El nivel actual ya fue decidido');
      await tx.approvalDecision.create({ data: { approvalRequestId: request.id, levelOrder: level.levelOrder, decision: dto.decision as ApprovalDecisionType, decidedBy, notes: dto.notes?.trim() || null } });
      if (dto.decision === 'REJECTED') {
        return tx.approvalRequest.update({ where: { id: request.id }, data: { status: ApprovalRequestStatus.REJECTED, completedAt: new Date() }, include: { decisions: true } });
      }
      const nextLevel = request.approvalFlow.levels.filter((item) => item.required && item.levelOrder > level.levelOrder).sort((a, b) => a.levelOrder - b.levelOrder)[0];
      return tx.approvalRequest.update({
        where: { id: request.id },
        data: nextLevel ? { currentLevel: nextLevel.levelOrder } : { status: ApprovalRequestStatus.APPROVED, completedAt: new Date() },
        include: { decisions: true },
      });
    });
  }

  private async ensureAdmin(username: string) {
    const user = await this.prisma.user.findUnique({ where: { username }, include: { roles: { include: { role: true } } } });
    if (!user?.isActive || !user.roles.some((item) => item.role.code === 'ADMIN')) throw new ForbiddenException('Se requiere rol ADMIN');
  }
}
