import {
  CanActivate,
  ExecutionContext,
  HttpException,
  Injectable,
  mixin,
  Type,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { PrismaService } from 'src/prisma/prisma.service';
import config from '../config';

export interface JwtPayload {
  id: string;
  email: string;
  role: string;
  iat?: number;
  exp?: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export function AuthGuard(...roles: string[]): Type<CanActivate> {
  @Injectable()
  class MiddlewaresGuard implements CanActivate {
    constructor(
      readonly jwtService: JwtService,
      readonly prisma: PrismaService,
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
      const request = context.switchToHttp().getRequest<Request>();
      const authHeader = request.headers.authorization;
      const token =
        authHeader && authHeader.startsWith('Bearer ')
          ? authHeader.slice(7).trim()
          : undefined;

      if (!token) throw new HttpException('Unauthorized', 401);

      let decoded: JwtPayload;
      try {
        decoded = this.jwtService.verify<JwtPayload>(token, {
          secret: config.jwt.accessTokenSecret!,
        });
      } catch {
        throw new HttpException('Unauthorized', 401);
      }

      if (!decoded?.id) throw new HttpException('Unauthorized', 401);

      const user = await this.prisma.user.findUnique({
        where: { id: decoded.id },
        select: { id: true, email: true, role: true, isBlocked: true },
      });

      if (!user) throw new HttpException('Unauthorized', 401);
      if (user.isBlocked) {
        throw new HttpException('Your account has been blocked', 403);
      }

      if (roles.length && !roles.includes(user.role)) {
        throw new HttpException('Forbidden', 403);
      }

      request.user = {
        id: user.id,
        email: user.email,
        role: user.role,
      };
      return true;
    }
  }

  return mixin(MiddlewaresGuard);
}

export function OptionalAuthGuard(): Type<CanActivate> {
  @Injectable()
  class OptionalGuard implements CanActivate {
    constructor(readonly jwtService: JwtService) {}

    canActivate(context: ExecutionContext): boolean {
      const request = context.switchToHttp().getRequest<Request>();
      const authHeader = request.headers.authorization;
      const token =
        authHeader && authHeader.startsWith('Bearer ')
          ? authHeader.slice(7).trim()
          : undefined;

      if (token) {
        try {
          const decoded = this.jwtService.verify<JwtPayload>(token, {
            secret: config.jwt.accessTokenSecret!,
          });
          if (decoded?.id) {
            request.user = decoded;
          }
        } catch {
          // Ignore invalid optional tokens
        }
      }
      return true;
    }
  }

  return mixin(OptionalGuard);
}
