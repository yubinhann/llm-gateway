import { createHash, randomBytes } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ApiKeyCache } from './api-key-cache';

@Injectable()
export class ApiKeysService {
    constructor(private readonly prisma: PrismaService, private readonly cache: ApiKeyCache,) { }

    async create(name: string) {
        const key = `gw_${randomBytes(32).toString('base64url')}`;
        const keyHash = createHash('sha256').update(key).digest('hex');
        const { id } = await this.prisma.apiKey.create({ data: { name, keyHash } });

        return { id, name, key };
    }
    async revoke(id: string) {
        const { count } = await this.prisma.apiKey.updateMany({
            where: { id, revokedAt: null },
            data: { revokedAt: new Date() },
        });

        if (count === 0) throw new NotFoundException();

        this.cache.invalidate(id);
    }
}