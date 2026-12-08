import type { ChatBody } from '../chat/chat.schema';

export interface LlmProvider {
    complete(body: ChatBody): Promise<string>;
}

export const LLM_PROVIDER = Symbol('LLM_PROVIDER');