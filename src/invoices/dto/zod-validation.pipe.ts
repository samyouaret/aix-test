import { Injectable, type PipeTransform } from '@nestjs/common';
import type { z } from 'zod';
import { RequestError } from '../../domain/errors';

/** Validate a request body with a Zod schema; failures become a 400 RequestError. */
@Injectable()
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: z.ZodType<T>) {}

  transform(value: unknown): T {
    const parsed = this.schema.safeParse(value);
    if (!parsed.success) {
      const detail = parsed.error.issues
        .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
        .join('; ');
      throw new RequestError(`Invalid request payload (${detail})`, 'invalid_request', 400);
    }
    return parsed.data;
  }
}
