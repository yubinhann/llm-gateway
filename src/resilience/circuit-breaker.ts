import { ProviderError } from './provider.error';

export class CircuitOpenError extends Error { }

export class CircuitBreaker {
    private failures = 0;
    private openedAt: number | null = null;
    private probing = false;

    constructor(
        private readonly threshold = 5,
        private readonly cooldownMs = 30_000,
        private readonly now: () => number = Date.now,
    ) { }

    async *run(call: () => AsyncIterable<string>, signal: AbortSignal): AsyncIterable<string> {
        let probe = false;
        if (this.openedAt !== null) {
            // 대기 시간이 지나면 시험 요청 하나만 통과
            if (this.probing || this.now() - this.openedAt < this.cooldownMs) {
                throw new CircuitOpenError();
            }
            this.probing = probe = true;
        }

        try {
            yield* call();
            this.failures = 0;
            this.openedAt = null;
        } catch (error) {
            // 클라이언트 취소와 400 같은 요청 오류는 장애로 안 세요
            const ignored = signal.aborted || (error instanceof ProviderError && !error.retryable);
            if (!ignored) {
                this.failures++;
                if (probe || this.failures >= this.threshold) this.openedAt = this.now();
            }
            throw error;
        } finally {
            if (probe) this.probing = false;
        }
    }
}