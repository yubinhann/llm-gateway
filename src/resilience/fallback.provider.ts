import { Logger } from '@nestjs/common';
import type { ChatBody } from '../chat/chat.schema';
import type { LlmProvider, ProviderInfo } from '../providers/llm-provider';
import { CircuitBreaker, CircuitOpenError } from './circuit-breaker';
import { ProviderError, ProviderTimeoutError } from './provider.error';
import { withRetry } from './retry';
export interface NamedProvider {
    name: string;
    provider: LlmProvider;
}

export class FallbackProvider implements LlmProvider {
    private readonly logger = new Logger(FallbackProvider.name);
    private readonly breakers = new Map<string, CircuitBreaker>();

    constructor(
        private readonly providers: NamedProvider[],
        private readonly retryDelayMs = 500,
        private readonly newBreaker = () => new CircuitBreaker(),
    ) {
        for (const { name } of providers) this.breakers.set(name, this.newBreaker());
    }

    async *stream(body: ChatBody, signal: AbortSignal, info?: ProviderInfo): AsyncIterable<string> {
        let firstError: unknown;

        for (const { name, provider } of this.providers) {
            const breaker = this.breakers.get(name)!;
            let started = false;
            try {
                for await (const text of breaker.run(
                    () => withRetry(() => provider.stream(body, signal), signal, 2, this.retryDelayMs),
                    signal,
                )) {
                    if (!started && info) info.provider = name;
                    started = true;
                    this.logger.log(`DEBUG info=${info ? '있음' : '없음'} name=${name}`);
                    yield text;
                }
                return;
            } catch (error) {
                const fallbackable =
                    error instanceof CircuitOpenError ||
                    error instanceof ProviderError ||
                    error instanceof ProviderTimeoutError;
                if (started || signal.aborted || !fallbackable) throw error;

                this.logger.warn(`${name} 실패, 다음 제공자로 전환: ${(error as Error).message}`);
                if (firstError === undefined || firstError instanceof CircuitOpenError) {
                    firstError = error;
                }
            }
        }
        throw firstError;
    }
}