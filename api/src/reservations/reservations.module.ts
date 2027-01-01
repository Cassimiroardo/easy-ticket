import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventsModule } from '../events/events.module.js';
import { Order } from '../orders/order.entity.js';
import { ReservationExpirationService } from './reservation-expiration.service.js';
import { Reservation } from './reservation.entity.js';
import { ReservationsController } from './reservations.controller.js';
import { ReservationsService } from './reservations.service.js';
import { TicketStockService } from './ticket-stock.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Reservation, Order]), EventsModule],
  controllers: [ReservationsController],
  providers: [
    ReservationsService,
    ReservationExpirationService,
    TicketStockService,
  ],
})
export class ReservationsModule {}
