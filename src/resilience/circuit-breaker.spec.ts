import { CircuitBreaker, CircuitOpenError } from './circuit-breaker';
import { ProviderError } from './provider.error';

async function* ok() { yield 'ok'; }
async function* fail(): AsyncIterable<string> { throw new ProviderError(503); }

describe('CircuitBreaker', () => {
    it('연속 실패하면 차단하고, 시간이 지나 성공하면 닫힌다', async () => {
        let time = 0;
        const breaker = new CircuitBreaker(2, 1000, () => time);
        const run = async (call: () => AsyncIterable<string>) => {
            let result = '';
            for await (const t of breaker.run(call, new AbortController().signal)) result += t;
            return result;
        };

        await expect(run(fail)).rejects.toThrow(ProviderError);
        await expect(run(fail)).rejects.toThrow(ProviderError);
        await expect(run(ok)).rejects.toThrow(CircuitOpenError);

        time = 1000;
        await expect(run(ok)).resolves.toBe('ok');
    });
});