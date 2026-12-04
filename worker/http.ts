import { AnalysisError, errorMessages } from '../shared/errors';
import type { ErrorCode } from '../shared/errors';
import { MAX_BODY_BYTES } from '../shared/limits';

const statuses: Record<ErrorCode, number> = {
  invalid_request: 400,
  invalid_origin: 403,
  unsupported_media: 415,
  too_large: 413,
  unavailable: 503,
  rate_limited: 429,
  busy: 429,
  timed_out: 504,
  invalid_output: 502,
  method_not_allowed: 405,
  not_found: 404,
};

export function responseHeaders(origin?: string): Headers {
  const headers = new Headers({
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    Vary: 'Origin',
  });
  if (origin) headers.set('Access-Control-Allow-Origin', origin);
  return headers;
}

export function errorResponse(code: ErrorCode, origin?: string): Response {
  const headers = responseHeaders(origin);
  if (code === 'method_not_allowed') headers.set('Allow', 'POST, OPTIONS');
  return Response.json(
    { error: { code, message: errorMessages[code] } },
    { status: statuses[code], headers },
  );
}

export async function readJson(request: Request, signal: AbortSignal): Promise<unknown> {
  const type = request.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase();
  const encoding = request.headers.get('Content-Encoding');
  if (type !== 'application/json' || (encoding && encoding.toLowerCase() !== 'identity')) {
    throw new AnalysisError('unsupported_media');
  }

  const length = request.headers.get('Content-Length');
  if (length !== null && !/^\d+$/u.test(length)) throw new AnalysisError('invalid_request');
  if (Number(length) > MAX_BODY_BYTES) throw new AnalysisError('too_large');
  const reader = request.body?.getReader();
  if (!reader) throw new AnalysisError('invalid_request');

  const cancel = () => {
    void reader.cancel().catch(() => undefined);
  };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: false });
    const parts: string[] = [];
    let bytes = 0;
    for (;;) {
      signal.throwIfAborted();
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > MAX_BODY_BYTES) throw new AnalysisError('too_large');
      parts.push(decoder.decode(chunk.value, { stream: true }));
    }
    signal.throwIfAborted();
    parts.push(decoder.decode());
    const parsed: unknown = JSON.parse(parts.join(''));
    return parsed;
  } catch (error) {
    cancel();
    signal.throwIfAborted();
    throw error instanceof AnalysisError ? error : new AnalysisError('invalid_request');
  } finally {
    signal.removeEventListener('abort', cancel);
    reader.releaseLock();
  }
}
