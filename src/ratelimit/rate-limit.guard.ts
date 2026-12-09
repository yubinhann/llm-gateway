import {
    CanActivate, ExecutionContext, HttpException, HttpStatus,
    Injectable, ServiceUnavailableException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { RedisService } from './redis.service';

// 증가와 만료 설정을 한 번에 실행해요
const SCRIPT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return { count, redis.call('TTL', KEYS[1]) }
`;

@Injectable()
export class RateLimitGuard implements CanActivate {
    constructor(private readonly redis: RedisService) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const http = context.switchToHttp();
        const { apiKeyId } = http.getRequest<Request & { apiKeyId?: string }>();
        if (!apiKeyId) throw new Error('ApiKeyGuard가 먼저 실행되어야 합니다');

        const limit = Number(process.env.RATE_LIMIT_RPM ?? 10);
        let count: number;
        let ttl: number;
        try {
            [count, ttl] = (await this.redis.eval(SCRIPT, 1, `ratelimit:${apiKeyId}`, 60)) as [number, number];
        } catch {
            throw new ServiceUnavailableException(); // Redis 장애 시 거절
        }

        if (count > limit) {
            http.getResponse<Response>().setHeader('Retry-After', ttl);
            throw new HttpException('요청 한도를 초과했습니다', HttpStatus.TOO_MANY_REQUESTS);
        }
        return true;
    }
}