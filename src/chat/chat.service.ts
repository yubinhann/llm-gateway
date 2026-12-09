import { BadGatewayException, GatewayTimeoutException, Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { LLM_PROVIDER } from '../providers/llm-provider';
import type { LlmProvider } from '../providers/llm-provider';
import type { ChatBody } from './chat.schema';
import { withRetry } from '../resilience/retry';
import { ProviderError, ProviderTimeoutError } from '../resilience/provider.error';
import { CircuitBreaker, CircuitOpenError } from '../resilience/circuit-breaker';
import { error } from 'console';

@Injectable()
export class ChatService {
    constructor(@Inject(LLM_PROVIDER) private readonly provider: LlmProvider) { }

    private readonly breaker = new CircuitBreaker();

    stream(body: ChatBody, signal: AbortSignal) {
        return this.breaker.run(
            () => withRetry(() => this.provider.stream(body, signal), signal),
            signal,
        );
    }

    async completions(body: ChatBody, signal: AbortSignal) {
        let content = '';
        try {
            for await (const text of this.stream(body, signal)) content += text;
        } catch (error) {
            if (error instanceof CircuitOpenError) throw new ServiceUnavailableException();
            if (error instanceof ProviderTimeoutError) throw new GatewayTimeoutException();
            if (error instanceof ProviderError) throw new BadGatewayException();
            throw error;
        }
        return { content };
    }
}