import { DurableObject } from 'cloudflare:workers';
import { z } from 'zod';

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
const LEASE_MS = 5 * MINUTE_MS;
const LEDGER_KEY = 'ledger';

export const quotas = {
  perIpMinute: 3,
  perIpDay: 10,
  concurrent: 2,
  dailyCalls: 40,
  dailyNeurons: 8_000,
  lifetimeCalls: 640,
  lifetimeNeurons: 128_000,
} as const;

const count = z.number().int().nonnegative();
const ledgerSchema = z
  .strictObject({
    version: z.literal(1),
    day: count,
    dailyCalls: count,
    dailyNeurons: count,
    lifetimeCalls: count,
    lifetimeNeurons: count,
    visitors: z.record(
      z.string().regex(/^[a-f0-9]{64}$/u),
      z.strictObject({
        minute: count,
        minuteCount: count,
        dailyCount: count,
      }),
    ),
    leases: z.array(z.strictObject({ id: z.uuid(), expires: count })).max(quotas.concurrent),
  })
  .refine(
    (value) =>
      value.dailyCalls <= value.lifetimeCalls &&
      value.dailyNeurons <= value.lifetimeNeurons &&
      new Set(value.leases.map(({ id }) => id)).size === value.leases.length,
  );

type Ledger = z.infer<typeof ledgerSchema>;

type Reservation = { visitor: string; firstAttempt: boolean; neurons: number };
export type Admission = { lease: string } | { error: 'rate_limited' | 'busy' | 'unavailable' };

function rollDay(ledger: Ledger, day: number): void {
  if (day > ledger.day) {
    ledger.day = day;
    ledger.dailyCalls = 0;
    ledger.dailyNeurons = 0;
    ledger.visitors = {};
  }
}

export class AnalysisQuota extends DurableObject {
  initialize(): boolean {
    const storage = this.ctx.storage;
    return storage.transactionSync(() => {
      const existing = storage.kv.get(LEDGER_KEY);
      if (existing !== undefined) {
        return ledgerSchema.safeParse(existing).success;
      }
      const initial: Ledger = {
        version: 1,
        day: Math.floor(Date.now() / DAY_MS),
        dailyCalls: 0,
        dailyNeurons: 0,
        lifetimeCalls: 0,
        lifetimeNeurons: 0,
        visitors: {},
        leases: [],
      };
      storage.kv.put(LEDGER_KEY, initial);
      return true;
    });
  }

  async reserve({ visitor, firstAttempt, neurons }: Reservation): Promise<Admission> {
    if (!/^[a-f0-9]{64}$/u.test(visitor) || !Number.isSafeInteger(neurons) || neurons <= 0) {
      return { error: 'unavailable' };
    }
    const storage = this.ctx.storage;
    const now = Date.now();
    const day = Math.floor(now / DAY_MS);
    const minute = Math.floor(now / MINUTE_MS);
    const result = storage.transactionSync((): Admission => {
      const { data: ledger } = ledgerSchema.safeParse(storage.kv.get(LEDGER_KEY));
      if (!ledger || day < ledger.day) return { error: 'unavailable' };
      rollDay(ledger, day);

      const previous = ledger.visitors[visitor];
      const dailyCount = previous?.dailyCount ?? 0;
      const minuteCount = previous?.minute === minute ? previous.minuteCount : 0;
      if (
        (firstAttempt && (dailyCount >= quotas.perIpDay || minuteCount >= quotas.perIpMinute)) ||
        ledger.dailyCalls >= quotas.dailyCalls ||
        ledger.lifetimeCalls >= quotas.lifetimeCalls ||
        ledger.dailyNeurons + neurons > quotas.dailyNeurons ||
        ledger.lifetimeNeurons + neurons > quotas.lifetimeNeurons
      ) {
        return { error: 'rate_limited' };
      }

      ledger.leases = ledger.leases.filter(({ expires }) => expires > now);
      if (ledger.leases.length >= quotas.concurrent) return { error: 'busy' };

      if (firstAttempt) {
        ledger.visitors[visitor] = {
          minute,
          minuteCount: minuteCount + 1,
          dailyCount: dailyCount + 1,
        };
      }
      const lease = crypto.randomUUID();
      ledger.leases.push({ id: lease, expires: now + LEASE_MS });
      ledger.dailyCalls += 1;
      ledger.lifetimeCalls += 1;
      ledger.dailyNeurons += neurons;
      ledger.lifetimeNeurons += neurons;
      storage.kv.put(LEDGER_KEY, ledger);
      return { lease };
    });
    if ('lease' in result) await storage.setAlarm((day + 1) * DAY_MS);
    return result;
  }

  release(lease: string): boolean {
    const storage = this.ctx.storage;
    return storage.transactionSync(() => {
      const { data: ledger } = ledgerSchema.safeParse(storage.kv.get(LEDGER_KEY));
      if (!ledger) return false;
      ledger.leases = ledger.leases.filter(({ id }) => id !== lease);
      storage.kv.put(LEDGER_KEY, ledger);
      return true;
    });
  }

  alarm(): void {
    const storage = this.ctx.storage;
    storage.transactionSync(() => {
      const { data: ledger } = ledgerSchema.safeParse(storage.kv.get(LEDGER_KEY));
      if (!ledger) return;
      const now = Date.now();
      rollDay(ledger, Math.floor(now / DAY_MS));
      ledger.leases = ledger.leases.filter(({ expires }) => expires > now);
      storage.kv.put(LEDGER_KEY, ledger);
    });
  }
}

export function quotaFor(namespace: DurableObjectNamespace<AnalysisQuota>) {
  return namespace.getByName('pdf-insight-budget-v1');
}
