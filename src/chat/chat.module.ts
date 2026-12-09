import { Module } from '@nestjs/common';
import { LLM_PROVIDER } from '../providers/llm-provider';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { GeminiProvider } from '../providers/gemini.providers';
import { RedisService } from '../ratelimit/redis.service';
import { RateLimitGuard } from '../ratelimit/rate-limit.guard';

@Module({
  controllers: [ChatController],
  providers: [
    ChatService,
    { provide: LLM_PROVIDER, useClass: GeminiProvider },
    RedisService,
    RateLimitGuard
  ],
})
export class ChatModule { }