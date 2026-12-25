export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** Calls the shop's own API. Failures throw an ApiError with a message that is safe to show. */
export async function api<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const isFile = body instanceof Blob;
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': isFile ? body.type : 'application/json' },
      body: body === undefined ? undefined : isFile ? body : JSON.stringify(body),
      // A request that hangs gives up instead of leaving the page stuck. Photos get longer to upload.
      signal: AbortSignal.timeout(isFile ? 120_000 : 20_000)
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new ApiError('The shop took too long to answer. Please try again.', 0);
    }
    throw new ApiError('We could not reach the shop. Check your internet and try again.', 0);
  }
  if (response.status === 204) return undefined as T;
  const result = await response.json().catch(() => null) as (T & { error?: string }) | null;
  if (!response.ok || !result) {
    throw new ApiError(result?.error ?? 'Something went wrong on our side. Please try again in a minute.', response.status);
  }
  return result;
}

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong. Please try again.';
