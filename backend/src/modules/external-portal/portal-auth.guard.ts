import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

export interface PortalClaims {
  sub: string;
  clientId: string;
  email: string;
  portal: true;
}

export interface PortalRequest {
  headers: { authorization?: string };
  portalUser: PortalClaims;
}

@Injectable()
export class PortalAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<PortalRequest>();
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException('Autenticación del portal requerida');
    try {
      const claims = await this.jwt.verifyAsync<PortalClaims>(token);
      if (!claims.portal || !claims.sub || !claims.clientId) throw new UnauthorizedException('Token del portal inválido');
      request.portalUser = claims;
      return true;
    } catch {
      throw new UnauthorizedException('Sesión del portal inválida o expirada');
    }
  }
}
