import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { ZodError } from 'zod';
import { ApiError } from './api-error';

interface ErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof ApiError) {
      response
        .status(exception.status)
        .json(toBody(exception.code, exception.message, exception.details));
      return;
    }

    if (exception instanceof ZodError) {
      response.status(400).json(
        toBody('validation_error', 'Request validation failed', {
          issues: exception.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        }),
      );
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();
      if (typeof payload === 'string') {
        response.status(status).json(toBody(httpCode(status), payload));
      } else {
        const record = payload as Record<string, unknown>;
        const message =
          typeof record.message === 'string'
            ? record.message
            : Array.isArray(record.message)
              ? record.message.join('; ')
              : exception.message;
        response.status(status).json(toBody(httpCode(status), message, record.details));
      }
      return;
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        response
          .status(409)
          .json(toBody('conflict', 'A resource with these values already exists'));
        return;
      }
      if (exception.code === 'P2025') {
        response.status(404).json(toBody('not_found', 'Resource not found'));
        return;
      }
    }

    if (isDatabaseUnavailable(exception)) {
      response
        .status(HttpStatus.SERVICE_UNAVAILABLE)
        .json(toBody('database_unavailable', 'The database is temporarily unavailable'));
      return;
    }

    this.logger.error(
      exception instanceof Error ? (exception.stack ?? exception.message) : String(exception),
    );
    response.status(500).json(toBody('internal_error', 'An unexpected error occurred'));
  }
}

function toBody(code: string, message: string, details?: unknown): ErrorBody {
  return details === undefined
    ? { error: { code, message } }
    : { error: { code, message, details } };
}

function httpCode(status: number): string {
  switch (status) {
    case 400:
      return 'bad_request';
    case 401:
      return 'unauthorized';
    case 403:
      return 'forbidden';
    case 404:
      return 'not_found';
    case 409:
      return 'conflict';
    case 429:
      return 'rate_limited';
    default:
      return status >= 500 ? 'internal_error' : 'request_failed';
  }
}

function isDatabaseUnavailable(exception: unknown): boolean {
  if (!(exception instanceof Error)) {
    return false;
  }
  return (
    exception.name === 'PrismaClientInitializationError' ||
    /can't reach database server|connection terminated|ECONNREFUSED/i.test(exception.message)
  );
}
