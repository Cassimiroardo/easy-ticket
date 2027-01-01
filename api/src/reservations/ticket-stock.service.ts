import { Inject, Injectable } from '@nestjs/common';
import { REDIS_CLIENT, type RedisClient } from '../redis/redis.module.js';

const RESERVE_SCRIPT = `
local stock = tonumber(redis.call('GET', KEYS[1]))

if stock == nil then
  return -1
end

if stock <= 0 then
  return 0
end

redis.call('DECR', KEYS[1])
return 1
`;

// Skips the increment when the key is gone: INCRBY would create it.
const RELEASE_SCRIPT = `
if redis.call('EXISTS', KEYS[1]) == 1 then
  redis.call('INCRBY', KEYS[1], ARGV[1])
end
`;

export type ReserveResult = 'reserved' | 'sold-out' | 'not-loaded';

@Injectable()
export class TicketStockService {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: RedisClient) {}

  async reserve(eventId: string): Promise<ReserveResult> {
    const result = await this.redis.eval(RESERVE_SCRIPT, {
      keys: [this.key(eventId)],
    });

    switch (result) {
      case 1:
        return 'reserved';
      case 0:
        return 'sold-out';
      default:
        return 'not-loaded';
    }
  }

  async release(eventId: string, count = 1): Promise<void> {
    await this.redis.eval(RELEASE_SCRIPT, {
      keys: [this.key(eventId)],
      arguments: [String(count)],
    });
  }

  // NX keeps the current value if another request loaded the stock first.
  async load(eventId: string, available: number): Promise<void> {
    await this.redis.set(this.key(eventId), available, { condition: 'NX' });
  }

  private key(eventId: string): string {
    return `event:${eventId}:stock`;
  }
}
