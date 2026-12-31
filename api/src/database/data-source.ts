import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { Event } from '../events/event.entity.js';
import { Order } from '../orders/order.entity.js';
import { Payment } from '../payments/payment.entity.js';
import { Reservation } from '../reservations/reservation.entity.js';

// Local development only: variables that are already set take precedence.
const envFile = join(import.meta.dirname, '../../../.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  host: process.env.POSTGRES_HOST ?? 'localhost',
  port: Number(process.env.POSTGRES_PORT ?? 5433),
  database: process.env.POSTGRES_DB ?? 'easy_ticket',
  username: process.env.POSTGRES_USER ?? 'easy_ticket',
  password: process.env.POSTGRES_PASSWORD,
  entities: [Event, Reservation, Order, Payment],
  migrations: [join(import.meta.dirname, 'migrations/*.js')],
  synchronize: false,
  // gen_random_uuid() is built into PostgreSQL, no extension needed.
  uuidExtension: 'pgcrypto',
  installExtensions: false,
  connectTimeoutMS: 3000,
};

export default new DataSource(dataSourceOptions);
