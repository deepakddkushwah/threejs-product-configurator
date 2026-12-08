/**
 * Base REST API client abstraction.
 * In production, replace `mockTransport` with `fetch` against real pricing / Shopify / CRM endpoints.
 */

export interface ApiRequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(message: string, status = 500, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export async function executeMockApiCall<T>(
  handler: () => T,
  latencyMs = 90,
  options?: ApiRequestOptions
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (options?.signal?.aborted) {
      reject(new ApiError('Request aborted', 499, 'ABORTED'));
      return;
    }

    const timer = window.setTimeout(() => {
      try {
        resolve(handler());
      } catch (err) {
        reject(
          err instanceof ApiError
            ? err
            : new ApiError(err instanceof Error ? err.message : 'Unexpected mock API failure', 500)
        );
      }
    }, latencyMs);

    options?.signal?.addEventListener(
      'abort',
      () => {
        window.clearTimeout(timer);
        reject(new ApiError('Request aborted', 499, 'ABORTED'));
      },
      { once: true }
    );
  });
}
