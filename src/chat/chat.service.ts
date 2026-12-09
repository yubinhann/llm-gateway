import { Inject, Injectable } from '@nestjs/common';
import { LLM_PROVIDER } from '../providers/llm-provider';
import type { LlmProvider } from '../providers/llm-provider';
import type { ChatBody } from './chat.schema';

@Injectable()
export class ChatService {
    constructor(@Inject(LLM_PROVIDER) private readonly provider: LlmProvider) { }

    stream(body: ChatBody, signal: AbortSignal) {
        return this.provider.stream(body, signal);
    }

    async completions(body: ChatBody, signal: AbortSignal) {
        let content = '';
        for await (const text of this.stream(body, signal)) content += text;
        return { content };
    }
}