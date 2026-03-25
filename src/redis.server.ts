import { Injectable, Inject } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class RedisLockService {
  constructor(@Inject('REDIS_CLIENT') private readonly redis: Redis) {}

  async acquireLock(key: string, ttl = 5000): Promise<string | null> {
    const lockValue = `${Date.now()}-${Math.random()}`;
    const result = await this.redis.set(key, lockValue, 'PX', ttl, 'NX');
    return result === 'OK' ? lockValue : null;
  }

  async releaseLock(key: string, lockValue: string): Promise<void> {
    const script = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;
    await this.redis.eval(script, 1, key, lockValue);
  }

  async acquireLocks(
    keys: string[],
    ttl = 5000,
  ): Promise<Map<string, string> | null> {
    const sortedKeys = [...keys].sort();
    const acquiredLocks = new Map<string, string>();
    try {
      for (const key of sortedKeys) {
        const lockValue = await this.acquireLock(key, ttl);
        if (!lockValue) {
          for (const [k, v] of acquiredLocks) await this.releaseLock(k, v);
          return null;
        }
        acquiredLocks.set(key, lockValue);
      }
      return acquiredLocks;
    } catch (error) {
      for (const [k, v] of acquiredLocks) await this.releaseLock(k, v);
      throw error;
    }
  }

  async releaseLocks(locks: Map<string, string>): Promise<void> {
    await Promise.all(
      Array.from(locks.entries()).map(([key, value]) =>
        this.releaseLock(key, value),
      ),
    );
  }
}
