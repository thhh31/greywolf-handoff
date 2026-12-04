export const invoiceFields = {
  document: {
    language: 'pl',
    type: 'faktura',
    title: 'Faktura nr TEST/12/2026',
    date: '2026-12-01',
  },
  summary:
    'Faktura dotyczy przygotowania raportu z audytu. Wartość netto usługi wynosi 2400 PLN, a kwota z podatkiem VAT to 2952 PLN. Płatność przelewem jest wymagana do 15 grudnia 2026 roku.',
  keyPoints: [
    'Sprzedawcą jest Przykładowa Pracownia A sp. z o.o.',
    'Nabywcą jest Przykładowa Pracownia B sp. z o.o.',
    'Podatek VAT wynosi 552 PLN.',
    'Płatność przelewem do 15 grudnia 2026 roku.',
  ],
  entities: {
    organizations: ['Przykładowa Pracownia A sp. z o.o.', 'Przykładowa Pracownia B sp. z o.o.'],
    people: [],
  },
  amounts: [
    { value: 2400, currency: 'PLN', context: 'Wartość netto' },
    { value: 552, currency: 'PLN', context: 'Podatek VAT' },
    { value: 2952, currency: 'PLN', context: 'Wartość brutto' },
  ],
  dates: [
    { date: '2026-12-01', context: 'Data wystawienia' },
    { date: '2026-12-15', context: 'Termin płatności' },
  ],
  keywords: ['audyt', 'faktura', 'przelew'],
};

export const reportFields = {
  document: { language: 'en', type: 'raport', title: 'Test workshop report', date: null },
  summary:
    'Example Studio ran an onboarding workshop on November 18, 2026. Twelve volunteers tried the prototype and nine finished without assistance. The team plans to revise the navigation labels.',
  keyPoints: [
    'Twelve participants tried the prototype.',
    'Nine finished without help.',
    'Navigation labels will be revised.',
  ],
  entities: { organizations: ['Example Studio'], people: [] },
  amounts: [],
  dates: [{ date: '2026-11-18', context: 'Workshop date' }],
  keywords: ['onboarding', 'prototype', 'navigation'],
};

export function completion(fields: unknown = invoiceFields) {
  return { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(fields) } }] };
}
