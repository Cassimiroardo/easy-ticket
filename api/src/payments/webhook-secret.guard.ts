import { createHash, timingSafeEqual } from 'node:crypto';
import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

interface RequestWithHeaders {
  headers: Record<string, string | string[] | undefined>;
}

@Injectable()
export class WebhookSecretGuard implements CanActivate {
  private readonly expected: Buffer;

  constructor() {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET;

    if (!secret) {
      throw new Error('PAYMENT_WEBHOOK_SECRET is not set');
    }

    this.expected = hash(secret);
  }

  canActivate(context: ExecutionContext): boolean {
    const received = context.switchToHttp().getRequest<RequestWithHeaders>()
      .headers['x-webhook-secret'];

    // Constant-time comparison: the response time reveals nothing.
    if (
      typeof received !== 'string' ||
      !timingSafeEqual(hash(received), this.expected)
    ) {
      throw new UnauthorizedException('Segredo do webhook inválido');
    }

    return true;
  }
}

// timingSafeEqual needs both values to have the same length.
function hash(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}
