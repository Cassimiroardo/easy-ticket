import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Reservation } from '../reservations/reservation.entity.js';

export enum OrderStatus {
  Pending = 'pending',
  Paid = 'paid',
  Refused = 'refused',
}

@Entity('orders')
@Unique('orders_reservation_id_key', ['reservationId'])
@Unique('orders_idempotency_key_key', ['idempotencyKey'])
@Check('orders_amount_cents_check', 'amount_cents >= 0')
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid', { name: 'reservation_id' })
  reservationId!: string;

  // One order per reservation, enforced by the unique constraint above.
  @ManyToOne(() => Reservation, { nullable: false })
  @JoinColumn({ name: 'reservation_id' })
  reservation!: Reservation;

  @Column('uuid', { name: 'idempotency_key' })
  idempotencyKey!: string;

  @Column('integer', { name: 'amount_cents' })
  amountCents!: number;

  @Column('enum', {
    enum: OrderStatus,
    enumName: 'order_status',
    default: OrderStatus.Pending,
  })
  status!: OrderStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
