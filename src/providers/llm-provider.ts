import type { ChatBody } from '../chat/chat.schema';

export interface LlmProvider {
    stream(body: ChatBody, signal: AbortSignal): AsyncIterable<string>;
}

export const LLM_PROVIDER = Symbol('LLM_PROVIDER');