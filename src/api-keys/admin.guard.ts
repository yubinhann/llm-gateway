import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';

@Injectable()
export class AdminGuard implements CanActivate {
    canActivate(context: ExecutionContext): boolean {
        const request = context.switchToHttp().getRequest<Request>();
        const token = process.env.ADMIN_TOKEN;

        if (!token || request.headers.authorization !== `Bearer ${token}`) {
            throw new UnauthorizedException();
        }
        return true;
    }
}