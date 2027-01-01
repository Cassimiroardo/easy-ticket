import { BadRequestException, ParseUUIDPipe } from '@nestjs/common';

export function requiredUuid(field: string): ParseUUIDPipe {
  return new ParseUUIDPipe({
    exceptionFactory: () =>
      new BadRequestException(`${field} deve ser um UUID válido`),
  });
}
