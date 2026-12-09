import { setTimeout as sleep } from 'node:timers/promises';
import { Injectable } from '@nestjs/common';
import type { ChatBody } from '../chat/chat.schema';
import type { LlmProvider } from './llm-provider';

@Injectable()
export class MockProvider implements LlmProvider {
    async *stream(body: ChatBody, signal: AbortSignal) {
        const lastMessage = body.messages[body.messages.length - 1];
        const words = `mock 응답: ${lastMessage.content}`.split(' ');

        for (const [index, word] of words.entries()) {
            await sleep(300, undefined, { signal });
            yield index === 0 ? word : ` ${word}`;
        }
    }
}