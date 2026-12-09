import { Injectable, Logger } from '@nestjs/common';
import type { ChatBody } from '../chat/chat.schema';
import { ProviderError, ProviderTimeoutError } from '../resilience/provider.error';
import type { LlmProvider } from './llm-provider';

interface OpenAiChunk {
    choices?: { delta?: { content?: string | null } }[];
}

/** Groq는 OpenAI 형식(chat/completions)*/
@Injectable()
export class GroqProvider implements LlmProvider {
    private readonly logger = new Logger(GroqProvider.name);

    async *stream(body: ChatBody, signal: AbortSignal) {
        const model = process.env.GROQ_MODEL;
        const apiKey = process.env.GROQ_API_KEY;
        if (!model || !apiKey) throw new Error('GROQ_MODEL, GROQ_API_KEY가 필요합니다');

        const timeout = AbortSignal.timeout(30_000);
        let response: Response;
        try {
            response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${apiKey}`,
                },
                body: JSON.stringify({ model, messages: body.messages, stream: true }),
                signal: AbortSignal.any([signal, timeout]),
            });
        } catch (error) {
            if (signal.aborted) throw error; // 클라이언트가 취소
            if (timeout.aborted) throw new ProviderTimeoutError();
            this.logger.error(error, (error as Error).cause);
            throw new ProviderError();
        }

        if (!response.ok || !response.body) {
            this.logger.error(`Groq ${response.status}: ${await response.text()}`);
            throw new ProviderError(response.status);
        }

        const decoder = new TextDecoder();
        let buffer = '';

        for await (const bytes of response.body) {
            buffer += decoder.decode(bytes, { stream: true });
            const events = buffer.split(/\r?\n\r?\n/);
            buffer = events.pop() ?? '';

            for (const event of events) {
                if (!event.startsWith('data: ')) continue;
                const data = event.slice(6).trim();
                if (data === '[DONE]') return;

                const chunk = JSON.parse(data) as OpenAiChunk;
                const text = chunk.choices?.[0]?.delta?.content;
                if (text) yield text;
            }
        }
    }
}