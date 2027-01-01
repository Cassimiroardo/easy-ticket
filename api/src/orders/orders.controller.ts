import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
} from '@nestjs/common';
import { requiredUuid } from '../common/required-uuid.js';
import { IdempotencyKey } from './idempotency-key.decorator.js';
import { type OrderDetails, OrdersService } from './orders.service.js';

interface StatusResponse {
  status(code: number): unknown;
}

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  async create(
    @IdempotencyKey(requiredUuid('Idempotency-Key')) idempotencyKey: string,
    @Body('reservationId', requiredUuid('reservationId')) reservationId: string,
    @Res({ passthrough: true }) response: StatusResponse,
  ): Promise<OrderDetails> {
    const { order, created } = await this.ordersService.create(
      idempotencyKey,
      reservationId,
    );

    response.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return order;
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<OrderDetails> {
    return this.ordersService.findOne(id);
  }
}
