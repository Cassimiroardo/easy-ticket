import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  ParseEnumPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { requiredUuid } from '../common/required-uuid.js';
import { NotificationIdPipe } from './notification-id.pipe.js';
import { PaymentStatus } from './payment.entity.js';
import { PaymentsService } from './payments.service.js';
import { WebhookSecretGuard } from './webhook-secret.guard.js';

function requiredStatus(): ParseEnumPipe<typeof PaymentStatus> {
  return new ParseEnumPipe(PaymentStatus, {
    exceptionFactory: () =>
      new BadRequestException('status deve ser approved ou refused'),
  });
}

@Controller('webhooks/payments')
@UseGuards(WebhookSecretGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  async receive(
    @Body('notificationId', NotificationIdPipe) notificationId: string,
    @Body('orderId', requiredUuid('orderId')) orderId: string,
    @Body('status', requiredStatus()) status: PaymentStatus,
  ): Promise<void> {
    await this.paymentsService.process({ notificationId, orderId, status });
  }
}
