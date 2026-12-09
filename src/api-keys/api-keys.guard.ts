import { createHash } from 'node:crypto';
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ApiKeyGuard implements CanActivate {
    constructor(private readonly prisma: PrismaService) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest<Request>();
        const [type, key] = request.headers.authorization?.split(' ') ?? [];

        if (type !== 'Bearer' || !key) throw new UnauthorizedException();

        const keyHash = createHash('sha256').update(key).digest('hex');
        const apiKey = await this.prisma.apiKey.findUnique({ where: { keyHash } });

        if (!apiKey || apiKey.revokedAt) throw new UnauthorizedException();

        (request as Request & { apiKeyId?: string }).apiKeyId = apiKey.id;

        return true;
    }
}