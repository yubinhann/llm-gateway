import { Injectable } from '@nestjs/common';

const TTL_MS = 30_000;
const MAX_ENTRIES = 10_000;

@Injectable()
export class ApiKeyCache {
    private readonly byHash = new Map<string, { id: string; expiresAt: number }>();
    private readonly hashById = new Map<string, string>();

    get(hash: string): string | undefined {
        const entry = this.byHash.get(hash);
        if (!entry) return undefined;
        if (entry.expiresAt < Date.now()) {
            this.byHash.delete(hash);
            this.hashById.delete(entry.id);
            return undefined;
        }
        return entry.id;
    }

    set(hash: string, id: string): void {
        if (this.byHash.size >= MAX_ENTRIES) {
            const oldest = this.byHash.keys().next().value;
            if (oldest !== undefined) {
                const old = this.byHash.get(oldest);
                this.byHash.delete(oldest);
                if (old) this.hashById.delete(old.id);
            }
        }
        this.byHash.set(hash, { id, expiresAt: Date.now() + TTL_MS });
        this.hashById.set(id, hash);
    }

    invalidate(id: string): void {
        const hash = this.hashById.get(id);
        if (hash) this.byHash.delete(hash);
        this.hashById.delete(id);
    }
}