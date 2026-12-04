import { env } from 'cloudflare:workers';
import { evictDurableObject, reset, runInDurableObject } from 'cloudflare:test';
import { afterEach, expect, it } from 'vitest';
import type { WorkerSettings } from '../../worker/handler';
import { quotaFor, quotas } from '../../worker/quota';

const namespace = (env as Pick<WorkerSettings, 'QUOTA'>).QUOTA;
const visitor = 'a'.repeat(64);
const reservation = { visitor, firstAttempt: true, neurons: 300 };

afterEach(async () => {
  await reset();
});

it('admits only two concurrent invocations, including after object eviction', async () => {
  const quota = quotaFor(namespace);
  await quota.initialize();
  const attempts = await Promise.all(
    Array.from({ length: 10 }, (_, index) => {
      return quota.reserve({ ...reservation, visitor: index.toString(16).repeat(64) });
    }),
  );
  const admitted = attempts.flatMap((result) => ('lease' in result ? [result.lease] : []));
  expect(admitted).toHaveLength(2);
  expect(attempts.filter((result) => 'error' in result)).toHaveLength(8);

  await evictDurableObject(quota);
  const reopened = quotaFor(namespace);
  await reopened.initialize();
  expect(await reopened.reserve(reservation)).toMatchObject({ error: 'busy' });
  await reopened.release(admitted[0]!);
  expect(await reopened.reserve(reservation)).toMatchObject({ lease: expect.any(String) });
  const ledger = await runInDurableObject(reopened, (_object, state) =>
    state.storage.kv.get('ledger'),
  );
  expect(ledger).toMatchObject({ dailyCalls: 3, lifetimeCalls: 3, lifetimeNeurons: 900 });
  expect(JSON.stringify(ledger)).not.toContain('192.0.2.1');
});

it('blocks global budget races and never refunds completed invocations', async () => {
  const quota = quotaFor(namespace);
  await quota.initialize();
  const expensive = { ...reservation, neurons: quotas.dailyNeurons - 100 };
  const states = await Promise.all([quota.reserve(expensive), quota.reserve(expensive)]);
  const admitted = states.find((result) => 'lease' in result);
  expect(states.filter((result) => 'lease' in result)).toHaveLength(1);
  expect(states).toContainEqual({ error: 'rate_limited' });
  if (!admitted || !('lease' in admitted)) throw new Error('Expected reservation');
  await quota.release(admitted.lease);
  expect(await quota.reserve(reservation)).toMatchObject({ error: 'rate_limited' });
});

it('caps an IP independently of the global budget and counts corrections as model invocations', async () => {
  const quota = quotaFor(namespace);
  await quota.initialize();
  for (let count = 0; count < quotas.perIpMinute; count += 1) {
    const added = await quota.reserve(reservation);
    if (!('lease' in added)) throw new Error('Expected reservation');
    await quota.release(added.lease);
  }
  expect(await quota.reserve(reservation)).toMatchObject({ error: 'rate_limited' });
  expect(await quota.reserve({ ...reservation, firstAttempt: false })).toMatchObject({
    lease: expect.any(String),
  });
  expect(
    await runInDurableObject(quota, (_object, state) => state.storage.kv.get('ledger')),
  ).toMatchObject({ dailyCalls: 4, lifetimeNeurons: 1_200 });
});

it('resets the UTC daily allowance independently of lifetime totals', async () => {
  const quota = quotaFor(namespace);
  await quota.initialize();
  await runInDurableObject(quota, (_object, state) => {
    const previousDay = Math.floor(Date.now() / 86_400_000) - 1;
    const current = state.storage.kv.get<object>('ledger');
    state.storage.kv.put('ledger', {
      ...current,
      day: previousDay,
      dailyCalls: 40,
      dailyNeurons: 8_000,
      lifetimeCalls: 40,
      lifetimeNeurons: 8_000,
      visitors: { ['b'.repeat(64)]: { dailyCount: 1, minute: 0, minuteCount: 1 } },
    });
  });
  expect(await quota.reserve(reservation)).toMatchObject({ lease: expect.any(String) });
  const ledger = await runInDurableObject(quota, (_object, state) =>
    state.storage.kv.get('ledger'),
  );
  expect(ledger).toMatchObject({
    dailyCalls: 1,
    lifetimeCalls: 41,
    dailyNeurons: 300,
    lifetimeNeurons: 8_300,
  });
  expect(JSON.stringify(ledger)).not.toContain('b'.repeat(64));
});

it('fails closed on inconsistent state and never resets an exhausted lifetime cap', async () => {
  const quota = quotaFor(namespace);
  await quota.initialize();
  await runInDurableObject(quota, (_object, state) => {
    const current = state.storage.kv.get<object>('ledger');
    state.storage.kv.put('ledger', { ...current, lifetimeCalls: quotas.lifetimeCalls });
  });
  expect(await quota.reserve(reservation)).toMatchObject({ error: 'rate_limited' });
  await runInDurableObject(quota, (_object, state) =>
    state.storage.kv.put('ledger', { version: 1 }),
  );
  expect(await quota.reserve(reservation)).toEqual({ error: 'unavailable' });
  expect(await quota.initialize()).toBe(false);
});
