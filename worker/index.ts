import { handleRequest } from './handler';
import type { WorkerSettings } from './handler';
import { MODEL_ID } from './model';

export { AnalysisQuota } from './quota';

interface Env extends WorkerSettings {
  AI: Ai;
}

export default {
  fetch(request, env) {
    return handleRequest(request, env, (input, signal) => {
      // The binding documents rejectIfBusy. The installed type also supports a best-effort signal.
      const options = { rejectIfBusy: true, signal };
      return env.AI.run(MODEL_ID, input, options);
    });
  },
} satisfies ExportedHandler<Env>;
