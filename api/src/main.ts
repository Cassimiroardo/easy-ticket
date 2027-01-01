import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

const app = await NestFactory.create(AppModule);
// Closes database connections when Docker stops the container.
app.enableShutdownHooks();
await app.listen(process.env.PORT ?? 3000);
