import { Logger } from '@nestjs/common';
import type { ChatBody } from '../chat/chat.schema';
import type { LlmProvider } from '../providers/llm-provider';
import { CircuitBreaker, CircuitOpenError } from './circuit-breaker';
import { ProviderError, ProviderTimeoutError } from './provider.error';
import { withRetry } from './retry';

export interface NamedProvider {
    name: string;
    provider: LlmProvider;
}

/** 우선순위대로 시도하고, 응답이 시작되기 전에 실패하면 다음 제공자로 넘어가요 */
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

    async *stream(body: ChatBody, signal: AbortSignal): AsyncIterable<string> {
        let firstError: unknown;

        for (const { name, provider } of this.providers) {
            const breaker = this.breakers.get(name)!;
            let started = false;
            try {
                for await (const text of breaker.run(
                    () => withRetry(() => provider.stream(body, signal), signal, 2, this.retryDelayMs),
                    signal,
                )) {
                    started = true;
                    yield text;
                }
                return;
            } catch (error) {
                const fallbackable =
                    error instanceof CircuitOpenError ||
                    error instanceof ProviderError ||
                    error instanceof ProviderTimeoutError;
                // 응답이 시작됐거나, 취소됐거나, 코드 버그라면 넘어가지 않아요
                if (started || signal.aborted || !fallbackable) throw error;

                this.logger.warn(`${name} 실패, 다음 제공자로 전환: ${(error as Error).message}`);
                // 차단(503)보다 실제 원인(502, 504)을 알려줘요
                if (firstError === undefined || firstError instanceof CircuitOpenError) {
                    firstError = error;
                }
            }
        }
        throw firstError;
    }
}