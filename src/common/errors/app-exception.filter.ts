import { ArgumentsHost, Catch, HttpException, type ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import { AppError, ProviderError } from '../../invoices/domain/errors';

/**
 * Single place that turns classified errors into HTTP responses (spec §4). Business rejections
 * are not errors — they are returned as normal results.
 */
@Catch()
export class AppExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof AppError) {
      response.status(exception.httpStatus).json({
        error: {
          category: exception.category,
          code: exception.code,
          message: exception.message,
          ...(exception instanceof ProviderError ? { retryable: exception.retryable } : {}),
        },
      });
      return;
    }

    if (exception instanceof HttpException) {
      response.status(exception.getStatus()).json({
        error: { category: 'request', code: 'http_error', message: exception.message },
      });
      return;
    }

    response.status(500).json({
      error: { category: 'internal', code: 'internal_error', message: 'Internal server error' },
    });
  }
}
