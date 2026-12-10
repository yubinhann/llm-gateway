import { createHash } from 'node:crypto';
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { ApiKeyCache } from './api-key-cache';

@Injectable()
export class ApiKeyGuard implements CanActivate {
    constructor(private readonly prisma: PrismaService, private readonly cache: ApiKeyCache) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest<Request>();
        const [type, key] = request.headers.authorization?.split(' ') ?? [];

        if (type !== 'Bearer' || !key) throw new UnauthorizedException();

        const keyHash = createHash('sha256').update(key).digest('hex');

        let apiKeyId = this.cache.get(keyHash);
        if (!apiKeyId) {
            const apiKey = await this.prisma.apiKey.findUnique({ where: { keyHash } });

            if (!apiKey || apiKey.revokedAt) throw new UnauthorizedException();

            apiKeyId = apiKey.id;
            this.cache.set(keyHash, apiKeyId);
        }

        (request as Request & { apiKeyId?: string }).apiKeyId = apiKeyId;

        return true;
    }
}