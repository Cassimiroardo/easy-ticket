import {
  Controller,
  Get,
  Inject,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { REDIS_CLIENT, type RedisClient } from '../redis/redis.module.js';

@Controller('health')
export class HealthController {
  constructor(
    private readonly dataSource: DataSource,
    @Inject(REDIS_CLIENT) private readonly redis: RedisClient,
  ) {}

  @Get()
  async check(): Promise<{ status: string }> {
    const [database, redis] = await Promise.allSettled([
      this.dataSource.query('SELECT 1'),
      this.redis.ping(),
    ]);

    if (database.status === 'rejected') {
      throw new ServiceUnavailableException('Banco de dados indisponível');
    }

    if (redis.status === 'rejected') {
      throw new ServiceUnavailableException('Redis indisponível');
    }

    return { status: 'ok' };
  }
}
