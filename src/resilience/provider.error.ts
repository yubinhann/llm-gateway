export class ProviderError extends Error {
    constructor(readonly status?: number) {
        super(`provider error: ${status ?? 'network'}`);
    }

    get retryable() {
        return this.status === undefined || this.status === 429 || this.status >= 500;
    }
}

export class ProviderTimeoutError extends Error { }