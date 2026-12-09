import { setTimeout as sleep } from 'node:timers/promises';
import { ProviderError } from './provider.error';

export async function* withRetry(
    run: () => AsyncIterable<string>,
    signal: AbortSignal,
    maxRetries = 2,
    baseDelayMs = 500,
): AsyncIterable<string> {
    for (let attempt = 0; ; attempt++) {
        let started = false;
        try {
            for await (const text of run()) {
                started = true;
                yield text;
            }
            return;
        } catch (error) {
            const canRetry = !started && attempt < maxRetries
                && error instanceof ProviderError && error.retryable;
            if (!canRetry) throw error;

            // 대기 시간을 2배씩 늘리고, 약간의 무작위 값을 더해요
            await sleep(baseDelayMs * 2 ** attempt + Math.random() * 100, undefined, { signal });
        }
    }
}