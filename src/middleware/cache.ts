import { Redis } from 'ioredis';

export interface CacheStore {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  delete(key: string): Promise<void>;
  close(): Promise<void>;
}

class MemoryCacheStore implements CacheStore {
  private static readonly MAX_ENTRIES = 1000;
  private readonly store = new Map<string, { value: string; expiresAt: number }>();

  private evictIfNeeded(now: number): void {
    if (this.store.size < MemoryCacheStore.MAX_ENTRIES) return;
    for (const [k, entry] of this.store) {
      if (now > entry.expiresAt) {
        this.store.delete(k);
      }
    }
    while (this.store.size >= MemoryCacheStore.MAX_ENTRIES) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) break;
      this.store.delete(oldestKey);
    }
  }

  async get<T>(key: string): Promise<T | null> {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return JSON.parse(entry.value) as T;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    const now = Date.now();
    this.evictIfNeeded(now);
    this.store.set(key, {
      value: JSON.stringify(value),
      expiresAt: now + ttlSeconds * 1000,
    });
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  async close(): Promise<void> {
    this.store.clear();
  }
}

class RedisCacheStore implements CacheStore {
  constructor(private readonly redis: Redis) {}

  async get<T>(key: string): Promise<T | null> {
    const raw = await this.redis.get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    await this.redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  }

  async delete(key: string): Promise<void> {
    await this.redis.del(key);
  }

  async close(): Promise<void> {
    await this.redis.quit();
  }
}

export function createCacheStore(options?: {
  host?: string;
  port?: number;
  password?: string;
}): { cache: CacheStore; redis: Redis | null } {
  if (!options?.host) {
    return { cache: new MemoryCacheStore(), redis: null };
  }

  const redis = new Redis({
    host: options.host,
    port: options.port ?? 6379,
    password: options.password || undefined,
    maxRetriesPerRequest: 2,
    lazyConnect: false,
  });

  return { cache: new RedisCacheStore(redis), redis };
}
