import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

interface RequestWithHeaders {
  headers: Record<string, string | string[] | undefined>;
}

// Nest's @Headers() does not accept pipes, so it could not validate the UUID.
export const IdempotencyKey = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<RequestWithHeaders>().headers[
      'idempotency-key'
    ],
);
