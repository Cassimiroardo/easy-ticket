import { Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { Reservation } from './reservation.entity.js';
import {
  type ReservationDetails,
  ReservationsService,
} from './reservations.service.js';

@Controller()
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  @Post('events/:eventId/reservations')
  create(
    @Param('eventId', ParseUUIDPipe) eventId: string,
  ): Promise<Reservation> {
    return this.reservationsService.create(eventId);
  }

  @Get('reservations/:id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<ReservationDetails> {
    return this.reservationsService.findOne(id);
  }
}
