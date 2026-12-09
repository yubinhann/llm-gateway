import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type UsageStatus = 'success' | 'failed' | 'cancelled';

@Injectable()
export class UsageService {
    private readonly logger = new Logger(UsageService.name);

    constructor(private readonly prisma: PrismaService) { }

    record(entry: { apiKeyId?: string; provider?: string; status: UsageStatus; latencyMs: number }) {
        const { apiKeyId, provider, status, latencyMs } = entry;
        if (!apiKeyId) return;

        void Promise.resolve()
            .then(() => this.prisma.requestLog.create({ data: { apiKeyId, provider, status, latencyMs } }))
            .catch((error) => this.logger.error(error));
    }

    async summary(apiKeyId: string) {
        const rows = await this.prisma.requestLog.groupBy({
            by: ['provider', 'status'],
            where: { apiKeyId },
            _count: { _all: true },
        });
        return rows.map((r) => ({ provider: r.provider, status: r.status, count: r._count._all }));
    }
}