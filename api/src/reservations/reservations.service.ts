import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { EventsService } from '../events/events.service.js';
import { Order } from '../orders/order.entity.js';
import { Reservation, ReservationStatus } from './reservation.entity.js';
import {
  type ReserveResult,
  TicketStockService,
} from './ticket-stock.service.js';

const RESERVATION_DURATION_MS = 10 * 60 * 1000;

export interface ReservationDetails {
  id: string;
  eventId: string;
  status: ReservationStatus;
  expiresAt: Date;
  orderId: string | null;
}

@Injectable()
export class ReservationsService {
  constructor(
    @InjectRepository(Reservation)
    private readonly reservationsRepository: Repository<Reservation>,
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,
    private readonly eventsService: EventsService,
    private readonly ticketStock: TicketStockService,
  ) {}

  async create(eventId: string): Promise<Reservation> {
    const result = await this.reserveTicket(eventId);

    if (result !== 'reserved') {
      throw new ConflictException('Ingressos esgotados');
    }

    try {
      return await this.reservationsRepository.save(
        this.reservationsRepository.create({
          eventId,
          expiresAt: new Date(Date.now() + RESERVATION_DURATION_MS),
        }),
      );
    } catch (error) {
      await this.ticketStock.release(eventId);
      throw error;
    }
  }

  async findOne(id: string): Promise<ReservationDetails> {
    const reservation = await this.reservationsRepository.findOneBy({ id });

    if (!reservation) {
      throw new NotFoundException('Reserva não encontrada');
    }

    const order = await this.ordersRepository.findOneBy({ reservationId: id });
    // The deadline counts even before the expiration job updates the row.
    const isOverdue =
      reservation.status === ReservationStatus.Active &&
      reservation.expiresAt <= new Date();

    return {
      id: reservation.id,
      eventId: reservation.eventId,
      status: isOverdue ? ReservationStatus.Expired : reservation.status,
      expiresAt: reservation.expiresAt,
      orderId: order?.id ?? null,
    };
  }

  private async reserveTicket(eventId: string): Promise<ReserveResult> {
    const result = await this.ticketStock.reserve(eventId);

    if (result !== 'not-loaded') {
      return result;
    }

    await this.loadStock(eventId);
    return this.ticketStock.reserve(eventId);
  }

  // PostgreSQL is the source of truth when Redis has no stock for the event.
  private async loadStock(eventId: string): Promise<void> {
    const event = await this.eventsService.findOne(eventId);
    const taken = await this.reservationsRepository.countBy({
      eventId,
      status: In([ReservationStatus.Active, ReservationStatus.Completed]),
    });

    await this.ticketStock.load(eventId, event.totalTickets - taken);
  }
}
