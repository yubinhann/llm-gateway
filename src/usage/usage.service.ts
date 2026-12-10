import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type UsageStatus = 'success' | 'failed' | 'cancelled';

interface UsageRecord {
    apiKeyId: string;
    provider?: string;
    status: string;
    latencyMs: number;
}

const FLUSH_INTERVAL_MS = 1000;
const MAX_BATCH = 500;
const MAX_BUFFER = 10_000;

@Injectable()
export class UsageService implements OnModuleDestroy {
    private readonly logger = new Logger(UsageService.name);
    private buffer: UsageRecord[] = [];
    private inflight: Promise<void> | null = null;
    private dropped = 0;
    private readonly timer = setInterval(() => void this.flush(), FLUSH_INTERVAL_MS);

    constructor(private readonly prisma: PrismaService) {
        this.timer.unref();
    }

    record(entry: Omit<UsageRecord, 'apiKeyId'> & { apiKeyId?: string }): void {
        if (!entry.apiKeyId) return;
        if (this.buffer.length >= MAX_BUFFER) {
            this.dropped++;
            return;
        }
        this.buffer.push({ ...entry, apiKeyId: entry.apiKeyId });
        if (this.buffer.length >= MAX_BATCH) void this.flush();
    }

    flush(): Promise<void> {
        if (this.inflight) return this.inflight;
        if (this.buffer.length === 0) return Promise.resolve();

        if (this.dropped > 0) {
            this.logger.warn(`버퍼가 가득 차 사용 기록 ${this.dropped}건을 버렸습니다`);
            this.dropped = 0;
        }

        const batch = this.buffer.splice(0, MAX_BATCH);
        this.inflight = this.prisma.requestLog
            .createMany({ data: batch })
            .then(() => undefined)
            .catch((err) => {
                this.logger.error(`사용 기록 ${batch.length}건 저장 실패`, err);
            })
            .finally(() => {
                this.inflight = null;
            });
        return this.inflight;
    }

    async onModuleDestroy(): Promise<void> {
        clearInterval(this.timer);
        while (this.buffer.length > 0 || this.inflight) {
            await this.flush();
        }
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