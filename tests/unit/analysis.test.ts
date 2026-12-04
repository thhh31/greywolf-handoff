import { describe, expect, it } from 'vitest';
import { analysisSchema, modelSchema, serializeAnalysis } from '../../shared/analysis';
import { requestSchema, sanitizeFileName } from '../../shared/request';
import { invoiceFields, reportFields } from '../support/invoice';

const valid = {
  ...invoiceFields,
  document: { ...invoiceFields.document, fileName: 'faktura.pdf', pages: 2 },
};

describe('required exported analysis', () => {
  it('round-trips the exact brief schema and derives metadata separately', () => {
    const parsed = analysisSchema.parse(valid);
    expect(JSON.parse(serializeAnalysis(parsed))).toEqual(valid);
    expect(Object.keys(parsed)).toEqual([
      'document',
      'summary',
      'keyPoints',
      'entities',
      'amounts',
      'dates',
      'keywords',
    ]);
    expect(Object.keys(parsed.document)).toEqual([
      'fileName',
      'pages',
      'language',
      'type',
      'title',
      'date',
    ]);
    expect(modelSchema.safeParse(valid).success).toBe(false);
    expect(modelSchema.safeParse(invoiceFields).success).toBe(true);
  });

  it('rejects every missing top-level field and every missing metadata field', () => {
    for (const key of Object.keys(valid)) {
      expect(
        analysisSchema.safeParse(
          Object.fromEntries(Object.entries(valid).filter(([field]) => field !== key)),
        ).success,
      ).toBe(false);
    }
    for (const key of Object.keys(valid.document)) {
      const document = Object.fromEntries(
        Object.entries(valid.document).filter(([field]) => field !== key),
      );
      expect(analysisSchema.safeParse({ ...valid, document }).success).toBe(false);
    }
  });

  it.each([
    ['unlisted language', { document: { ...valid.document, language: 'zz' } }],
    ['unlisted document type', { document: { ...valid.document, type: 'invoice' } }],
    ['zero pages', { document: { ...valid.document, pages: 0 } }],
    ['invalid date', { document: { ...valid.document, date: '2026-02-29' } }],
    ['calendar overflow', { dates: [{ date: '2026-02-30', context: 'Data' }] }],
    ['invalid currency', { amounts: [{ value: 12, currency: 'ZZZ', context: 'Kwota' }] }],
    ['infinite amount', { amounts: [{ value: Infinity, currency: 'PLN', context: 'Kwota' }] }],
    ['wrong nested field', { entities: { organizations: [], person: [] } }],
    ['non-schema extension', { coverage: [1, 2] }],
    ['short summary', { summary: 'Tylko dwa zdania. To drugie.' }],
    [
      'long summary',
      { summary: 'Raz tutaj. Dwa tutaj. Trzy tutaj. Cztery tutaj. Pięć tutaj. Sześć tutaj.' },
    ],
    ['too few key points', { keyPoints: ['Jeden', 'Dwa'] }],
    ['duplicate key points', { keyPoints: ['Przykład', '  PRZYKŁAD ', 'Inny punkt'] }],
    ['blank context', { dates: [{ date: '2026-08-08', context: ' ' }] }],
  ])('rejects %s', (_description, change) => {
    expect(analysisSchema.safeParse({ ...valid, ...change }).success).toBe(false);
  });

  it('accepts nulls, empty arrays, historical currencies and an actual leap day', () => {
    expect(modelSchema.safeParse(reportFields).success).toBe(true);
    expect(
      analysisSchema.safeParse({
        ...valid,
        document: { ...valid.document, title: null, date: null, language: null },
        amounts: [{ value: 1, currency: 'BGN', context: 'Cena wyrażona w lewach' }],
        dates: [{ date: '2024-02-29', context: 'Termin' }],
      }).success,
    ).toBe(true);
  });
});

describe('PDF text request', () => {
  const request = {
    fileName: 'faktura.pdf',
    pages: 3,
    pageTexts: [
      { pageNumber: 1, text: 'Faktura za audyt' },
      { pageNumber: 3, text: 'Rozliczenie' },
    ],
    noTextPages: [2],
  };

  it('checks a complete and unique page partition', () => {
    expect(requestSchema.safeParse(request).success).toBe(true);
    expect(requestSchema.safeParse({ ...request, noTextPages: [1] }).success).toBe(false);
    expect(requestSchema.safeParse({ ...request, pages: 4 }).success).toBe(false);
    expect(requestSchema.safeParse({ ...request, noTextPages: [4] }).success).toBe(false);
    expect(
      requestSchema.safeParse({ ...request, pageTexts: [], noTextPages: [1, 2, 3] }).success,
    ).toBe(false);
  });

  it('normalizes and checks file names and handles the exact text limit', () => {
    expect(sanitizeFileName('..\\folder\\żółć\u202e.pdf')).toBe('żółć .pdf');
    expect(sanitizeFileName('...')).toBe('dokument.pdf');
    const pageTexts = [{ pageNumber: 1, text: 'a'.repeat(80_000) }];
    expect(
      requestSchema.safeParse({ ...request, pages: 1, pageTexts, noTextPages: [] }).success,
    ).toBe(true);
    expect(
      requestSchema.safeParse({
        ...request,
        pageTexts: [{ pageNumber: 1, text: '  \n' }, request.pageTexts[1]],
      }).success,
    ).toBe(false);
    expect(
      requestSchema.safeParse({
        ...request,
        pages: 1,
        pageTexts: [{ pageNumber: 1, text: 'ę'.repeat(80_001) }],
        noTextPages: [],
      }).success,
    ).toBe(false);
  });
});
