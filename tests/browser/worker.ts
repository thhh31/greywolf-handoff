// This Worker is used only by the loopback browser harness. It has no Workers AI binding.
import { handleRequest } from '../../worker/handler';
import type { WorkerSettings } from '../../worker/handler';
import { quotaFor } from '../../worker/quota';
import { completion, invoiceFields, reportFields } from '../support/invoice';

export { AnalysisQuota } from '../../worker/quota';

type LocalBindings = Pick<WorkerSettings, 'ALLOWED_ORIGIN' | 'QUOTA'>;

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === '/ready') return new Response(null, { status: 204 });
    const settings = {
      ...env,
      DEMO_ENABLED: 'true',
      DEMO_EXPIRES_AT: '2099-01-01T00:00:00Z',
      IP_HASH_KEY: 'offline-harness-only-ip-hash-value',
    };
    await quotaFor(settings.QUOTA).initialize();
    return handleRequest(
      request,
      settings,
      async ({ messages }) => {
        await new Promise((resolve) => setTimeout(resolve, 750));
        const source = messages[1]?.content ?? '';
        if (source.includes('Faktura nr TEST/12/2026')) return completion(invoiceFields);
        if (source.includes('Test workshop report')) return completion(reportFields);
        return completion(null);
      },
      () => '127.0.0.1',
    );
  },
} satisfies ExportedHandler<LocalBindings>;
