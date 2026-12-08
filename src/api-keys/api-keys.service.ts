import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ApiKeysService {
    constructor(private readonly prisma: PrismaService) { }

    async create(name: string) {
        const key = `gw_${randomBytes(32).toString('base64url')}`;
        const keyHash = createHash('sha256').update(key).digest('hex');
        const { id } = await this.prisma.apiKey.create({ data: { name, keyHash } });

        return { id, name, key }; // 원문 키는 이때만 보여줘요
    }
}