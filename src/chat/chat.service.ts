import { Inject, Injectable } from '@nestjs/common';
import { LLM_PROVIDER } from '../providers/llm-provider';
import type { LlmProvider } from '../providers/llm-provider';
import type { ChatBody } from './chat.schema';

@Injectable()
export class ChatService {
    constructor(@Inject(LLM_PROVIDER) private readonly provider: LlmProvider) { }

    async completions(body: ChatBody) {
        const content = await this.provider.complete(body);

        return { content };
    }
}