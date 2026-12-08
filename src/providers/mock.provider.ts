import { Injectable } from '@nestjs/common';
import type { ChatBody } from '../chat/chat.schema';
import type { LlmProvider } from './llm-provider';

@Injectable()
export class MockProvider implements LlmProvider {
    async complete(body: ChatBody): Promise<string> {
        const lastMessage = body.messages[body.messages.length - 1];

        return `mock 응답: ${lastMessage.content}`;
    }
}