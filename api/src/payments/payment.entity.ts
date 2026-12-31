import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Order } from '../orders/order.entity.js';

export enum PaymentStatus {
  Approved = 'approved',
  Refused = 'refused',
}

@Entity('payments')
@Unique('payments_notification_id_key', ['notificationId'])
export class Payment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid', { name: 'order_id' })
  orderId!: string;

  @ManyToOne(() => Order, { nullable: false })
  @JoinColumn({ name: 'order_id' })
  order!: Order;

  // ID sent by the payment provider, so a repeated webhook has no effect.
  @Column('text', { name: 'notification_id' })
  notificationId!: string;

  @Column('enum', { enum: PaymentStatus, enumName: 'payment_status' })
  status!: PaymentStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
