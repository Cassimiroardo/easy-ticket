import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, QueryFailedError, Repository } from 'typeorm';
import { Event } from '../events/event.entity.js';
import {
  Reservation,
  ReservationStatus,
} from '../reservations/reservation.entity.js';
import { Order, OrderStatus } from './order.entity.js';

export interface OrderDetails {
  id: string;
  reservationId: string;
  amountCents: number;
  status: OrderStatus;
  createdAt: Date;
}

export interface CreateOrderResult {
  order: OrderDetails;
  created: boolean;
}

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,
  ) {}

  async create(
    idempotencyKey: string,
    reservationId: string,
  ): Promise<CreateOrderResult> {
    const { manager } = this.ordersRepository;
    // Most repeated clicks end here, without holding a connection in the lock
    // queue. The check inside the transaction covers simultaneous ones.
    const repeated = await this.findRepeated(
      manager,
      idempotencyKey,
      reservationId,
    );

    if (repeated) {
      return repeated;
    }

    try {
      return await manager.transaction((transaction) =>
        this.createInTransaction(transaction, idempotencyKey, reservationId),
      );
    } catch (error) {
      // The row lock covers one reservation. Only the unique constraint stops
      // the same key from being used for two reservations at the same time.
      if (isDuplicateKey(error)) {
        throw keyAlreadyUsed();
      }
      throw error;
    }
  }

  async findOne(id: string): Promise<OrderDetails> {
    const order = await this.ordersRepository.findOneBy({ id });

    if (!order) {
      throw new NotFoundException('Pedido não encontrado');
    }

    return toDetails(order);
  }

  private async createInTransaction(
    manager: EntityManager,
    idempotencyKey: string,
    reservationId: string,
  ): Promise<CreateOrderResult> {
    // Repeated clicks wait here, and so does the expiration job.
    const reservation = await manager.findOne(Reservation, {
      where: { id: reservationId },
      lock: { mode: 'pessimistic_write' },
    });

    if (!reservation) {
      throw new NotFoundException('Reserva não encontrada');
    }

    // Checked before the deadline: a retry gets its order even after it.
    const repeated = await this.findRepeated(
      manager,
      idempotencyKey,
      reservationId,
    );

    if (repeated) {
      return repeated;
    }

    if (await manager.existsBy(Order, { reservationId: reservation.id })) {
      throw new ConflictException('Esta reserva já tem um pedido');
    }

    if (
      reservation.status !== ReservationStatus.Active ||
      reservation.expiresAt <= new Date()
    ) {
      throw new ConflictException('A reserva não está mais válida');
    }

    const event = await manager.findOneByOrFail(Event, {
      id: reservation.eventId,
    });
    const order = await manager.save(
      manager.create(Order, {
        reservationId: reservation.id,
        idempotencyKey,
        amountCents: event.priceCents,
      }),
    );

    return { order: toDetails(order), created: true };
  }

  private async findRepeated(
    manager: EntityManager,
    idempotencyKey: string,
    reservationId: string,
  ): Promise<CreateOrderResult | null> {
    const order = await manager.findOneBy(Order, { idempotencyKey });

    if (!order) {
      return null;
    }

    // PostgreSQL returns UUIDs in lowercase.
    if (order.reservationId !== reservationId.toLowerCase()) {
      throw keyAlreadyUsed();
    }

    return { order: toDetails(order), created: false };
  }
}

function toDetails(order: Order): OrderDetails {
  return {
    id: order.id,
    reservationId: order.reservationId,
    amountCents: order.amountCents,
    status: order.status,
    createdAt: order.createdAt,
  };
}

function keyAlreadyUsed(): UnprocessableEntityException {
  return new UnprocessableEntityException(
    'Esta Idempotency-Key já foi usada em outra reserva',
  );
}

function isDuplicateKey(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    (error.driverError as { constraint?: string }).constraint ===
      'orders_idempotency_key_key'
  );
}
