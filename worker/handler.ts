import { withAbort } from '../shared/abort';
import { analysisSchema } from '../shared/analysis';
import { AnalysisError } from '../shared/errors';
import { API_TIMEOUT_MS } from '../shared/limits';
import { requestSchema } from '../shared/request';
import { errorResponse, readJson, responseHeaders } from './http';
import { isJsonModeError, parseCompletion, prepareModelInput } from './model';
import type { RunModel } from './model';
import { quotaFor } from './quota';
import type { Admission, AnalysisQuota } from './quota';

const MIN_RETRY_TIME_MS = 5_000;
const encoder = new TextEncoder();

export interface WorkerSettings {
  ALLOWED_ORIGIN: string;
  DEMO_ENABLED: string;
  DEMO_EXPIRES_AT: string;
  IP_HASH_KEY?: string;
  QUOTA_INIT_TOKEN?: string;
  QUOTA: DurableObjectNamespace<AnalysisQuota>;
}

async function visitorHash(secret: string, address: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const day = new Date().toISOString().slice(0, 10);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(`${day}\n${address}`));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join(
    '',
  );
}

async function initializeQuota(request: Request, env: WorkerSettings): Promise<Response> {
  const token = env.QUOTA_INIT_TOKEN;
  const given = request.headers.get('Authorization');
  if (
    request.method !== 'POST' ||
    env.DEMO_ENABLED !== 'false' ||
    !token ||
    token.length < 32 ||
    !given ||
    given.length > 200
  ) {
    return errorResponse('not_found');
  }
  const [expected, received] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(`Bearer ${token}`)),
    crypto.subtle.digest('SHA-256', encoder.encode(given)),
  ]);
  if (!crypto.subtle.timingSafeEqual(expected, received)) return errorResponse('not_found');

  try {
    if (!(await quotaFor(env.QUOTA).initialize())) return errorResponse('unavailable');
    return new Response(null, { status: 204, headers: responseHeaders() });
  } catch {
    return errorResponse('unavailable');
  }
}

function allowedOrigin(request: Request, expected: string): string | undefined {
  const origin = request.headers.get('Origin');
  if (!origin || origin !== expected) return;
  const parsed = URL.parse(expected);
  if (parsed?.origin === origin && ['http:', 'https:'].includes(parsed.protocol)) return origin;
}

export async function handleRequest(
  request: Request,
  env: WorkerSettings,
  runModel: RunModel,
  getClientAddress = (incoming: Request) => incoming.headers.get('CF-Connecting-IP'),
): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname === '/internal/initialize-quota') return initializeQuota(request, env);
  if (pathname !== '/api/analyze') return errorResponse('not_found');

  const origin = allowedOrigin(request, env.ALLOWED_ORIGIN);
  if (!origin) return errorResponse('invalid_origin');
  const headers = responseHeaders(origin);

  if (request.method === 'OPTIONS') {
    const requestedHeaders = request.headers.get('Access-Control-Request-Headers') ?? '';
    if (
      request.headers.get('Access-Control-Request-Method') !== 'POST' ||
      requestedHeaders
        .split(',')
        .some((value) => !['', 'content-type'].includes(value.trim().toLowerCase()))
    ) {
      return errorResponse('invalid_request', origin);
    }
    headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Content-Type');
    return new Response(null, { status: 204, headers });
  }
  if (request.method !== 'POST') return errorResponse('method_not_allowed', origin);

  const now = Date.now();
  const expires = Date.parse(env.DEMO_EXPIRES_AT);
  const secret = env.IP_HASH_KEY;
  if (
    env.DEMO_ENABLED !== 'true' ||
    !Number.isFinite(expires) ||
    expires <= now ||
    !secret ||
    secret.length < 32
  ) {
    return errorResponse('unavailable', origin);
  }

  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(API_TIMEOUT_MS)]);
  let attempts = 0;
  try {
    const data = await readJson(request, signal);
    const decoded = requestSchema.safeParse(data);
    if (!decoded.success) throw new AnalysisError('invalid_request');
    const input = decoded.data;
    const address = getClientAddress(request);
    if (!address || !/^[0-9a-f:.]{1,45}$/iu.test(address)) throw new AnalysisError('unavailable');

    const quota = quotaFor(env.QUOTA);
    const visitor = await withAbort(visitorHash(secret, address), signal);

    for (const firstAttempt of [true, false]) {
      signal.throwIfAborted();
      if (Date.now() >= expires) throw new AnalysisError('unavailable');
      if (!firstAttempt && Date.now() >= now + API_TIMEOUT_MS - MIN_RETRY_TIME_MS) break;

      const attempt = prepareModelInput(input, !firstAttempt);
      const admission = await withAbort<Admission>(
        quota.reserve({ visitor, firstAttempt, neurons: attempt.neurons }),
        signal,
      );
      if ('error' in admission) throw new AnalysisError(admission.error);
      signal.throwIfAborted();
      if (Date.now() >= expires) throw new AnalysisError('unavailable');
      if (!firstAttempt && Date.now() >= now + API_TIMEOUT_MS - MIN_RETRY_TIME_MS) break;

      let raw: unknown;
      try {
        attempts += 1;
        raw = await withAbort(runModel(attempt.body, signal), signal);
      } catch (error) {
        // An ambiguous failure can leave inference running after the HTTP response.
        // Keep both the reservation and its lease unless the provider reported a completed response.
        signal.throwIfAborted();
        if (!isJsonModeError(error)) throw new AnalysisError('unavailable');
      }

      const released = await withAbort(quota.release(admission.lease), signal);
      if (!released) throw new AnalysisError('unavailable');
      const fields = parseCompletion(raw);
      if (!fields) continue;

      const result = analysisSchema.parse({
        ...fields,
        document: { fileName: input.fileName, pages: input.pages, ...fields.document },
      });
      headers.set('X-Analysis-Attempts', String(attempts));
      return Response.json(result, { headers });
    }
    throw new AnalysisError('invalid_output');
  } catch (error) {
    const code = signal.aborted
      ? 'timed_out'
      : error instanceof AnalysisError
        ? error.code
        : 'unavailable';
    const response = errorResponse(code, origin);
    response.headers.set('X-Analysis-Attempts', String(attempts));
    return response;
  }
}
