/**
 * Error taxonomy (spec §4).
 *
 * Each failure is categorized so it can be handled, retried (where allowed), reported, and
 * observed distinctly. Business *rejection* is not an error — it is a `BusinessDecision`.
 *
 * A. request        → RequestError      (bad input; 4xx)
 * B. provider       → ProviderError     (transport; classified retryable / not)
 * C. extraction     → ExtractionError   (empty / malformed / schema mismatch)
 * E. persistence    → PersistenceError  (DB / transaction failures)
 */
export type ErrorCategory = 'request' | 'provider' | 'extraction' | 'persistence';

export class AppError extends Error {
  constructor(
    message: string,
    readonly category: ErrorCategory,
    readonly code: string,
    readonly httpStatus: number,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = new.target.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class RequestError extends AppError {
  constructor(message: string, code = 'invalid_request', httpStatus = 400) {
    super(message, 'request', code, httpStatus);
  }
}

export class ProviderError extends AppError {
  constructor(
    message: string,
    code: string,
    readonly retryable: boolean,
  ) {
    super(message, 'provider', code, 502);
  }
}

export class ExtractionError extends AppError {
  constructor(message: string, code: string) {
    super(message, 'extraction', code, 422);
  }
}

export class PersistenceError extends AppError {
  constructor(
    message: string,
    code = 'persistence_error',
    httpStatus = 500,
    options?: ErrorOptions,
  ) {
    super(message, 'persistence', code, httpStatus, options);
  }
}
