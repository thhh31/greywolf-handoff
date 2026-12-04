import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { analysisSchema } from '../../shared/analysis';
import { MAX_FILE_BYTES } from '../../shared/limits';
import { requestSchema } from '../../shared/request';

function fixture(name: string) {
  return fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url));
}

test('keyboard upload, real subpath worker, consent and identical JSON download', async ({
  page,
}) => {
  const problems: string[] = [];
  const workers: string[] = [];
  const calls: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  page.on('worker', (worker) => workers.push(worker.url()));
  page.on('request', (request) => {
    if (request.method() === 'POST') calls.push(request.url());
  });
  await page.goto('./');

  const action = page.getByRole('button', { name: 'Przeanalizuj dokument' });
  await expect(action).toBeDisabled();
  const choose = page.getByRole('button', { name: 'Wybierz plik' });
  await choose.focus();
  await expect(choose).toBeFocused();
  const [picker] = await Promise.all([page.waitForEvent('filechooser'), choose.press('Enter')]);
  await picker.setFiles(fixture('invoice-pl.pdf'));
  await expect(page.getByText('Plik jest gotowy do analizy.')).toBeVisible();
  const approval = page.getByRole('checkbox');
  await expect(approval).not.toBeChecked();
  await expect(action).toBeDisabled();
  expect(calls).toHaveLength(0);

  await approval.press('Space');
  await expect(approval).toBeChecked();
  const response = page.waitForResponse(
    (response) => response.url().endsWith('/api/analyze') && response.request().method() === 'POST',
  );
  await action.press('Enter');
  await expect(page.getByRole('button', { name: 'Analizowanie…' })).toBeDisabled();
  const finished = await response;
  expect(finished.status()).toBe(200);
  expect(finished.headers()['access-control-allow-origin']).toBe(new URL(page.url()).origin);
  const submitted = requestSchema.parse(finished.request().postDataJSON());
  expect(submitted).toMatchObject({ fileName: 'invoice-pl.pdf', pages: 2, noTextPages: [] });
  expect(submitted.pageTexts.map(({ pageNumber }) => pageNumber)).toEqual([1, 2]);
  expect(submitted.pageTexts[0]?.text).toContain('Nabywca: Przykładowa Pracownia B');
  expect(submitted.pageTexts[1]?.text).toContain(
    'Wartość netto 2400 PLN, VAT 552 PLN, brutto 2952 PLN.',
  );
  expect(submitted.pageTexts[1]?.text).toContain('\n');

  await expect(page.getByRole('heading', { name: 'Wynik analizy' })).toBeFocused();
  await expect(page.getByText('Odczytano 2 z 2 stron')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Kwoty' })).toBeVisible();
  await expect(page.getByText('Podatek VAT', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Daty' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Organizacje i osoby' })).toBeVisible();
  await page.getByText('Podgląd JSON', { exact: true }).click();
  const rendered = await page.getByLabel('Zawartość JSON').textContent();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Pobierz JSON' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('invoice-pl-analiza.json');
  const data = await readFile(await download.path(), 'utf8');
  expect(data).toBe(rendered);
  expect(analysisSchema.parse(JSON.parse(data))).toEqual(await finished.json());
  expect(calls).toHaveLength(1);
  expect(
    workers.some((url) => /\/greywolf-handoff\/assets\/pdf\.worker\.min-[^/]+\.mjs$/u.test(url)),
  ).toBe(true);
  expect(problems).toEqual([]);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
});

test('360px drag and drop preserves the page partition and shows incomplete analysis', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('./');
  const buffer = await readFile(fixture('mixed-scan.pdf'));
  const data = await page.evaluateHandle(
    ({ name, bytes }) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([Uint8Array.from(bytes)], name));
      return transfer;
    },
    { name: 'mixed-scan.pdf', bytes: [...buffer] },
  );
  await page.locator('.drop-zone').dispatchEvent('drop', { dataTransfer: data });
  await data.dispose();

  await expect(page.getByText('Odczytano 2 z 3 stron')).toBeVisible();
  await expect(page.getByText(/Brak odczytanego tekstu na stronie 2/u)).toBeVisible();
  await page.getByRole('checkbox').check();
  const response = page.waitForResponse(
    (response) => response.url().endsWith('/api/analyze') && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Przeanalizuj dokument' }).click();
  const finished = await response;
  expect(finished.status()).toBe(200);
  const input = requestSchema.parse(finished.request().postDataJSON());
  expect(input.noTextPages).toEqual([2]);
  expect(input.pageTexts.map(({ pageNumber }) => pageNumber)).toEqual([1, 3]);
  expect(input.pageTexts[1]?.text).toContain('Termin płatności 2026-12-15.');
  await expect(page.getByText(/Analiza jest niepełna/u)).toBeVisible();
  await page.getByText('Podgląd JSON', { exact: true }).click();
  await expect(page.getByLabel('Zawartość JSON')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('rejects invalid PDFs and accepts exactly 10 MB without a model call', async ({ page }) => {
  await page.goto('./');
  const picker = page.locator('input[type=file]');
  const invoice = await readFile(fixture('invoice-pl.pdf'));
  let calls = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST') calls += 1;
  });

  await picker.setInputFiles({
    name: 'mislabeled.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('not a PDF'),
  });
  await expect(page.getByRole('alert')).toContainText('Wybierz prawidłowy plik PDF');
  await picker.setInputFiles({
    name: 'corrupt.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7\ntruncated'),
  });
  await expect(page.getByRole('alert')).toContainText('Nie udało się odczytać pliku');
  await picker.setInputFiles(fixture('password.pdf'));
  await expect(page.getByRole('alert')).toContainText('zabezpieczony hasłem');
  await picker.setInputFiles(fixture('all-scan.pdf'));
  await expect(page.getByRole('alert')).toContainText('z żadnej strony');
  await picker.setInputFiles(fixture('over-page-limit.pdf'));
  await expect(page.getByRole('alert')).toContainText('więcej niż 80 stron');

  const overflow = Buffer.alloc(MAX_FILE_BYTES + 1);
  invoice.copy(overflow);
  await picker.setInputFiles({
    name: 'too-large.pdf',
    mimeType: 'application/pdf',
    buffer: overflow,
  });
  await expect(page.getByRole('alert')).toContainText('przekracza limit 10 MB');

  const crossReference = invoice.toString('latin1').match(/startxref\s+(\d+)\s+%%EOF/u)?.[1];
  expect(crossReference).toBeDefined();
  const footer = Buffer.from(`\nstartxref\n${crossReference}\n%%EOF\n`);
  const exact = Buffer.concat([
    invoice,
    Buffer.alloc(MAX_FILE_BYTES - invoice.length - footer.length, 32),
    footer,
  ]);
  await picker.setInputFiles({
    name: 'boundary.pdf',
    mimeType: 'application/octet-stream',
    buffer: exact,
  });
  await expect(page.getByText('Plik jest gotowy do analizy.')).toBeVisible();
  expect(calls).toBe(0);
});

test('manual recovery from API failure preserves English document language', async ({ page }) => {
  await page.goto('./');
  await page.locator('input[type=file]').setInputFiles(fixture('report-en.pdf'));
  await page.getByRole('checkbox').check();
  await page.route('**/api/analyze', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await route.fulfill({
      status: 503,
      headers: { 'Access-Control-Allow-Origin': new URL(page.url()).origin },
      json: { error: { code: 'unavailable' } },
    });
  });
  await page.getByRole('button', { name: 'Przeanalizuj dokument' }).click();
  await expect(page.getByRole('alert')).toContainText('chwilowo niedostępna');
  await page.unroute('**/api/analyze');
  await page.getByRole('button', { name: 'Ponów analizę' }).click();
  await expect(page.getByRole('heading', { name: 'Wynik analizy' })).toBeVisible();
  await expect(page.locator('.summary')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.summary')).toContainText('Twelve volunteers');
  await expect(page.getByText('Brak kwot w odczytanym tekście.')).toBeVisible();
});

test('ignores a stale response after selecting a different file and clears consent', async ({
  page,
}) => {
  await page.goto('./');
  await page.locator('input[type=file]').setInputFiles(fixture('invoice-pl.pdf'));
  await page.getByRole('checkbox').check();
  let intercepted = 0;
  let completed = false;
  let unblock = () => {};
  const waitForNewFile = new Promise<void>((resolve) => {
    unblock = resolve;
  });
  await page.route('**/api/analyze', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    intercepted += 1;
    await waitForNewFile;
    await route
      .fulfill({
        status: 200,
        json: { stale: true },
        headers: { 'Access-Control-Allow-Origin': new URL(page.url()).origin },
      })
      .catch(() => undefined);
    completed = true;
  });
  await page.getByRole('button', { name: 'Przeanalizuj dokument' }).click();
  await expect.poll(() => intercepted).toBe(1);
  await page.locator('input[type=file]').setInputFiles(fixture('report-en.pdf'));
  await expect(page.getByText('Plik jest gotowy do analizy.')).toBeVisible();
  unblock();
  await expect.poll(() => completed).toBe(true);
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await expect(page.getByRole('heading', { name: 'Wynik analizy' })).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('rejects invalid HTTP 200 output before display or download', async ({ page }) => {
  await page.goto('./');
  await page.locator('input[type=file]').setInputFiles(fixture('invoice-pl.pdf'));
  await page.getByRole('checkbox').check();
  await page.route('**/api/analyze', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await route.fulfill({
      status: 200,
      headers: { 'Access-Control-Allow-Origin': new URL(page.url()).origin },
      json: { summary: '<b>nieprawidłowy wynik</b>' },
    });
  });
  await page.getByRole('button', { name: 'Przeanalizuj dokument' }).click();
  await expect(page.getByRole('alert')).toContainText('Nie udało się uzyskać poprawnego wyniku');
  await expect(page.getByRole('button', { name: 'Pobierz JSON' })).toHaveCount(0);
  await expect(page.getByText('nieprawidłowy wynik', { exact: true })).toHaveCount(0);
});
