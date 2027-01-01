import {
  BadRequestException,
  Injectable,
  type PipeTransform,
} from '@nestjs/common';

const MAX_LENGTH = 255;

@Injectable()
export class NotificationIdPipe implements PipeTransform<unknown, string> {
  transform(value: unknown): string {
    if (
      typeof value !== 'string' ||
      value.trim() === '' ||
      value.length > MAX_LENGTH
    ) {
      throw new BadRequestException(
        `notificationId deve ser um texto de até ${MAX_LENGTH} caracteres`,
      );
    }

    return value;
  }
}
