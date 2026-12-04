export const errorMessages = {
  invalid_request: 'Nie udało się odczytać danych do analizy. Wczytaj plik ponownie.',
  invalid_origin: 'Otwórz PDF Insight pod adresem udostępnionego demo.',
  unsupported_media: 'Wczytaj dokument za pomocą formularza PDF Insight.',
  too_large: 'Dokument ma zbyt dużo tekstu do jednej analizy. Wybierz krótszy PDF.',
  unavailable: 'Usługa analizy jest chwilowo niedostępna. Spróbuj ponownie później.',
  rate_limited: 'Osiągnięto limit analiz. Spróbuj ponownie później.',
  busy: 'Trwają inne analizy. Spróbuj ponownie za chwilę.',
  timed_out: 'Analiza trwała zbyt długo. Spróbuj ponownie lub wybierz krótszy dokument.',
  invalid_output: 'Nie udało się uzyskać poprawnego wyniku. Ponów analizę lub wybierz inny PDF.',
  method_not_allowed: 'Ta metoda jest niedostępna.',
  not_found: 'Nie znaleziono usługi analizy.',
} as const;

export type ErrorCode = keyof typeof errorMessages;

export class AnalysisError extends Error {
  constructor(public readonly code: ErrorCode) {
    super(errorMessages[code]);
    this.name = 'AnalysisError';
  }
}
