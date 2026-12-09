import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import type { ChatBody } from '../chat/chat.schema';
import type { LlmProvider } from './llm-provider';

interface GeminiChunk {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
}

@Injectable()
export class GeminiProvider implements LlmProvider {
    private readonly logger = new Logger(GeminiProvider.name);

    async *stream(body: ChatBody, signal: AbortSignal) {
        const model = process.env.GEMINI_MODEL;
        const apiKey = process.env.GEMINI_API_KEY;
        if (!model || !apiKey) throw new Error('GEMINI_MODEL, GEMINI_API_KEY가 필요합니다');

        const system = body.messages.filter((m) => m.role === 'system');
        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
                body: JSON.stringify({
                    systemInstruction: system.length
                        ? { parts: system.map((m) => ({ text: m.content })) }
                        : undefined,
                    contents: body.messages
                        .filter((m) => m.role !== 'system')
                        .map((m) => ({
                            role: m.role === 'assistant' ? 'model' : 'user',
                            parts: [{ text: m.content }],
                        })),
                }),
                signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
            },
        );

        if (!response.ok || !response.body) {
            this.logger.error(`Gemini ${response.status}: ${await response.text()}`);
            throw new BadGatewayException();
        }

        const decoder = new TextDecoder();
        let buffer = '';

        for await (const bytes of response.body) {
            buffer += decoder.decode(bytes, { stream: true });
            const events = buffer.split(/\r?\n\r?\n/);
            buffer = events.pop() ?? ''; // 덜 받은 조각은 남겨둬요

            for (const event of events) {
                if (!event.startsWith('data: ')) continue;
                const chunk = JSON.parse(event.slice(6)) as GeminiChunk;
                for (const part of chunk.candidates?.[0]?.content?.parts ?? []) {
                    if (part.text && !part.thought) yield part.text;
                }
            }
        }
    }
}