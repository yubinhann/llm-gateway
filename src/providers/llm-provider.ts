import type { ChatBody } from '../chat/chat.schema';
export interface ProviderInfo {
    provider?: string;
}
export interface LlmProvider {
    stream(body: ChatBody, signal: AbortSignal, info?: ProviderInfo): AsyncIterable<string>;
}

export const LLM_PROVIDER = Symbol('LLM_PROVIDER');

