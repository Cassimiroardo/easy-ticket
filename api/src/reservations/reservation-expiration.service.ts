import { Injectable } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Reservation, ReservationStatus } from './reservation.entity.js';
import { TicketStockService } from './ticket-stock.service.js';

const CHECK_INTERVAL_MS = 5000;

@Injectable()
export class ReservationExpirationService {
  constructor(
    @InjectRepository(Reservation)
    private readonly reservationsRepository: Repository<Reservation>,
    private readonly ticketStock: TicketStockService,
  ) {}

  @Interval(CHECK_INTERVAL_MS)
  async expireReservations(): Promise<void> {
    // With several API instances, each row is updated, and returned, only once.
    const result = await this.reservationsRepository
      .createQueryBuilder()
      .update()
      .set({ status: ReservationStatus.Expired })
      .where('status = :active AND expires_at <= now()', {
        active: ReservationStatus.Active,
      })
      .returning('event_id')
      .execute();

    const countByEvent = new Map<string, number>();
    for (const row of result.raw as { event_id: string }[]) {
      countByEvent.set(row.event_id, (countByEvent.get(row.event_id) ?? 0) + 1);
    }

    for (const [eventId, count] of countByEvent) {
      await this.ticketStock.release(eventId, count);
    }
  }
}
