import { Logger, Module } from '@nestjs/common';
import { LLM_PROVIDER } from '../providers/llm-provider';
import type { LlmProvider } from '../providers/llm-provider';
import { MockProvider } from '../providers/mock.provider';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { GeminiProvider } from '../providers/gemini.providers';
import { GroqProvider } from '../providers/groq.providers';
import { FallbackProvider } from '../resilience/fallback.provider';
import { RedisService } from '../ratelimit/redis.service';
import { RateLimitGuard } from '../ratelimit/rate-limit.guard';
import { UsageModule } from '../usage/usage.module';

@Module({
  imports: [UsageModule],
  controllers: [ChatController],
  providers: [
    ChatService,
    RedisService,
    RateLimitGuard,
    GeminiProvider,
    GroqProvider,
    MockProvider,
    {
      provide: LLM_PROVIDER,
      inject: [GeminiProvider, GroqProvider, MockProvider],
      useFactory: (gemini: GeminiProvider, groq: GroqProvider, mock: MockProvider) => {
        const available: Record<string, LlmProvider> = { gemini, groq, mock };
        const names = (process.env.LLM_PROVIDERS ?? 'gemini').split(',').map((n) => n.trim());
        new Logger('LLM').log(`제공자 순서: ${names.join(' → ')}`);
        return new FallbackProvider(
          names.map((name) => {
            const provider = available[name];
            if (!provider) throw new Error(`알 수 없는 제공자: ${name}`);
            return { name, provider };
          }),
        );
      },
    },
  ],
})
export class ChatModule { }