// Requests to the real backend. In development the Vite server forwards `/api` to it
// (see vite.config.ts), so the browser sees one origin and the refresh cookie just works.

import axios, { isAxiosError } from 'axios';
import type { AxiosRequestConfig } from 'axios';
import { ApiError } from './errors';
import type { ApiErrorCode } from './errors';

const client = axios.create({ baseURL: '/api', timeout: 20_000 });

const UNREACHABLE = 'The server cannot be reached. Please try again.';

/** The `code` of the backend's error body. */
const ERROR_CODES: Partial<Record<string, ApiErrorCode>> = {
  VALIDATION: 'VALIDATION',
  CONFLICT: 'VALIDATION',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  UNKNOWN: 'UNAVAILABLE',
};

interface ErrorBody {
  code: string;
  message: string;
  field?: unknown;
}

function isErrorBody(body: unknown): body is ErrorBody {
  return (
    typeof body === 'object' &&
    body !== null &&
    'code' in body &&
    typeof body.code === 'string' &&
    'message' in body &&
    typeof body.message === 'string'
  );
}

/** The body of a failed answer. A file is requested as a Blob, so its error body arrives as a Blob too. */
async function errorBodyOf(failure: unknown): Promise<unknown> {
  const data: unknown = isAxiosError(failure) ? failure.response?.data : undefined;
  if (!(data instanceof Blob)) return data;
  try {
    return JSON.parse(await data.text());
  } catch {
    return undefined;
  }
}

/** Every failure becomes an ApiError, so pages treat the server like the mock. */
async function toApiError(failure: unknown): Promise<ApiError> {
  const body = await errorBodyOf(failure);
  if (!isErrorBody(body)) return new ApiError('UNAVAILABLE', UNREACHABLE);
  const field = typeof body.field === 'string' ? body.field : undefined;
  return new ApiError(ERROR_CODES[body.code] ?? 'UNAVAILABLE', body.message, field);
}

export async function request<T = void>(config: AxiosRequestConfig): Promise<T> {
  try {
    const response = await client.request<T>(config);
    return response.data;
  } catch (failure) {
    throw await toApiError(failure);
  }
}
