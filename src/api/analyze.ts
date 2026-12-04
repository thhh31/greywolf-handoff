import { z } from 'zod';
import { analysisSchema } from '../../shared/analysis';
import { AnalysisError, errorMessages } from '../../shared/errors';
import { API_TIMEOUT_MS, MAX_BODY_BYTES } from '../../shared/limits';
import type { AnalysisRequest } from '../../shared/request';

const failedResponse = z.object({ error: z.object({ code: z.enum(errorMessagesToCodes()) }) });

function errorMessagesToCodes(): (keyof typeof errorMessages)[] {
  return Object.keys(errorMessages) as (keyof typeof errorMessages)[];
}

function endpoint(): URL {
  const base = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://127.0.0.1:8787' : '');
  const url = URL.parse(base);
  const loopback = url?.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
  if (!url || (!loopback && url.protocol !== 'https:') || url.username || url.password) {
    throw new AnalysisError('unavailable');
  }
  return new URL('/api/analyze', url.origin);
}

export async function analyze(document: AnalysisRequest, cancel: AbortSignal) {
  const body = JSON.stringify(document);
  if (new TextEncoder().encode(body).byteLength > MAX_BODY_BYTES)
    throw new AnalysisError('too_large');

  const signal = AbortSignal.any([cancel, AbortSignal.timeout(API_TIMEOUT_MS + 2_000)]);
  try {
    const response = await fetch(endpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      body,
      signal,
    });

    const raw: unknown = await response.json();
    if (!response.ok) {
      const failure = failedResponse.safeParse(raw);
      throw new AnalysisError(failure.data?.error.code ?? 'unavailable');
    }
    const parsed = analysisSchema.safeParse(raw);
    if (
      !parsed.success ||
      parsed.data.document.fileName !== document.fileName ||
      parsed.data.document.pages !== document.pages
    ) {
      throw new AnalysisError('invalid_output');
    }
    return parsed.data;
  } catch (error) {
    cancel.throwIfAborted();
    if (signal.aborted) throw new AnalysisError('timed_out');
    throw error instanceof AnalysisError ? error : new AnalysisError('unavailable');
  }
}
