import {
  Global,
  Inject,
  Logger,
  Module,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { createClient } from 'redis';

export const REDIS_CLIENT = Symbol('REDIS_CLIENT');
export type RedisClient = ReturnType<typeof buildClient>;

function buildClient() {
  return createClient({
    socket: {
      host: process.env.REDIS_HOST ?? 'localhost',
      port: Number(process.env.REDIS_PORT ?? 6379),
      connectTimeout: 3000,
    },
    // Fail right away while Redis is down, instead of holding the request.
    disableOfflineQueue: true,
  });
}

async function connect(): Promise<RedisClient> {
  const logger = new Logger('Redis');
  const client = buildClient();

  client.on('error', (error: Error) => {
    logger.error(error.message || error.name);
  });
  await client.connect();

  return client;
}

@Global()
@Module({
  providers: [{ provide: REDIS_CLIENT, useFactory: connect }],
  exports: [REDIS_CLIENT],
})
export class RedisModule implements OnApplicationShutdown {
  constructor(@Inject(REDIS_CLIENT) private readonly client: RedisClient) {}

  async onApplicationShutdown(): Promise<void> {
    if (this.client.isReady) {
      await this.client.close();
    } else {
      this.client.destroy();
    }
  }
}
