import { Event } from '../events/event.entity.js';
import dataSource from './data-source.js';

await dataSource.initialize();

try {
  await dataSource.getRepository(Event).upsert(
    {
      id: '3f0c8a52-6d1e-4b7a-9c35-2e8f1a7b4d60',
      name: 'Show de exemplo',
      venue: 'Teatro de exemplo',
      startsAt: new Date('2027-03-20T23:00:00.000Z'),
      priceCents: 12000,
      totalTickets: 100,
    },
    ['id'],
  );
  console.log('Evento de exemplo criado');
} finally {
  await dataSource.destroy();
}
