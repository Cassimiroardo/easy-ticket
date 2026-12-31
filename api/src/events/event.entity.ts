import { Check, Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('events')
@Check('events_price_cents_check', 'price_cents >= 0')
@Check('events_total_tickets_check', 'total_tickets >= 0')
export class Event {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('text')
  name!: string;

  @Column('text')
  venue!: string;

  @Column('timestamptz', { name: 'starts_at' })
  startsAt!: Date;

  @Column('integer', { name: 'price_cents' })
  priceCents!: number;

  @Column('integer', { name: 'total_tickets' })
  totalTickets!: number;
}
