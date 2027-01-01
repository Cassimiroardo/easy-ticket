import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, EntityManager, QueryFailedError } from 'typeorm';
import { Order, OrderStatus } from '../orders/order.entity.js';
import {
  Reservation,
  ReservationStatus,
} from '../reservations/reservation.entity.js';
import { Payment, PaymentStatus } from './payment.entity.js';

export interface PaymentNotification {
  notificationId: string;
  orderId: string;
  status: PaymentStatus;
}

@Injectable()
export class PaymentsService {
  constructor(private readonly dataSource: DataSource) {}

  async process(notification: PaymentNotification): Promise<void> {
    // Most repeated notifications end here, without holding a connection in the
    // lock queue. The check inside the transaction covers simultaneous ones.
    if (await this.isRepeated(this.dataSource.manager, notification)) {
      return;
    }

    try {
      await this.dataSource.transaction((manager) =>
        this.processInTransaction(manager, notification),
      );
    } catch (error) {
      // Same notification ID for two orders at once: the locks are different,
      // so only the unique constraint stops it.
      if (isDuplicateNotification(error)) {
        throw notificationAlreadyUsed();
      }
      throw error;
    }
  }

  private async processInTransaction(
    manager: EntityManager,
    notification: PaymentNotification,
  ): Promise<void> {
    const { notificationId, orderId, status } = notification;
    const { reservationId } = await this.findOrder(manager, orderId);
    // Repeated notifications wait here, and so does the expiration job.
    const reservation = await manager.findOneOrFail(Reservation, {
      where: { id: reservationId },
      lock: { mode: 'pessimistic_write' },
    });
    // Read again: the order may have changed while waiting for the lock.
    const order = await this.findOrder(manager, orderId);

    if (await this.isRepeated(manager, notification)) {
      return;
    }

    if (order.status !== OrderStatus.Pending) {
      throw new ConflictException('O pagamento deste pedido já foi definido');
    }

    if (status === PaymentStatus.Approved) {
      await this.approve(manager, order, reservation);
    } else {
      await this.refuse(manager, order, reservation);
    }

    await manager.insert(Payment, {
      orderId: order.id,
      notificationId,
      status,
    });
  }

  private async isRepeated(
    manager: EntityManager,
    { notificationId, orderId, status }: PaymentNotification,
  ): Promise<boolean> {
    const payment = await manager.findOneBy(Payment, { notificationId });

    if (!payment) {
      return false;
    }

    // PostgreSQL returns UUIDs in lowercase.
    if (
      payment.orderId !== orderId.toLowerCase() ||
      payment.status !== status
    ) {
      throw notificationAlreadyUsed();
    }

    return true;
  }

  private async approve(
    manager: EntityManager,
    order: Order,
    reservation: Reservation,
  ): Promise<void> {
    // Status, not deadline: while it is active the ticket is still held.
    if (reservation.status !== ReservationStatus.Active) {
      throw new ConflictException('A reserva deste pedido já expirou');
    }

    await manager.update(Order, order.id, { status: OrderStatus.Paid });
    await manager.update(Reservation, reservation.id, {
      status: ReservationStatus.Completed,
    });
  }

  private async refuse(
    manager: EntityManager,
    order: Order,
    reservation: Reservation,
  ): Promise<void> {
    await manager.update(Order, order.id, { status: OrderStatus.Refused });

    // Ends the deadline now. The expiration job returns the ticket, so only
    // one place in the code gives stock back.
    if (reservation.status === ReservationStatus.Active) {
      await manager.update(Reservation, reservation.id, {
        expiresAt: new Date(),
      });
    }
  }

  private async findOrder(manager: EntityManager, id: string): Promise<Order> {
    const order = await manager.findOneBy(Order, { id });

    if (!order) {
      throw new NotFoundException('Pedido não encontrado');
    }

    return order;
  }
}

function notificationAlreadyUsed(): UnprocessableEntityException {
  return new UnprocessableEntityException(
    'Este notificationId já foi usado com outros dados',
  );
}

function isDuplicateNotification(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    (error.driverError as { constraint?: string }).constraint ===
      'payments_notification_id_key'
  );
}
