# AI_LOG — dziennik pracy z AI

Implementacja, weryfikacja offline i ocena na żywo z Gemma 4. Szczegóły uruchomienia produkcyjnego i wyniki są w dzienniku prac.

## Narzędzia

- ChatGPT: analiza briefu, dokumentu testowego i publicznego ogłoszenia; przygotowanie proponowanych instrukcji AGENTS.md, skills i planu weryfikacji.
- Codex użył terminala, rejestru npm i dokumentacji producentów do sprawdzenia środowiska, wersji bibliotek, konfiguracji Pages i limitów Cloudflare.
- Codex zaimplementował aplikację i uruchomił ESLint, TypeScript, Vitest, lokalny workerd z SQLite, Playwright, ReportLab, Poppler i Gitleaks. Podgląd w README to zrzut z działającej aplikacji na danych syntetycznych.

## 3–5 kluczowych promptów

1. **Rozpoznanie przed wdrożeniem, 3 grudnia 2026.** Kandydat poprosił „First, inspect this repository and the actual available development environment.” Sprawdziłem narzędzia lokalne i wersje proponowanych zależności. Wskazałem brak pliku testowego oraz potrzebę potwierdzenia dostępu do usług. Plan i limity przedstawiłem do akceptacji.
2. **Implementacja lokalna, 3 grudnia 2026.** Kandydat napisał „Proceed autonomously with local implementation.” W tym samym poleceniu zatwierdził stos i poprosił o rezerwację kosztu zależną od wielkości żądania. Powstał przepływ PDF.js → Worker → walidacja → JSON oraz testy atomowej rezerwacji i zachowania limitów po przerwaniu żądania.
3. **Instrukcja analizy, wersja 1.** Prompt zaczyna się od „You extract and summarize facts from the readable pages of a PDF.” Oddziela instrukcję od JSON-u z tekstem stron. Vitest sprawdził przekazanie ról i formatu do adaptera testowego. W pierwszej ocenie na żywo odpowiedzi zachowały schemat i zignorowały obie próby manipulacji.
4. **Korekta odpowiedzi, wersja 1.** Komunikat „The previous response was invalid.” jest dodawany po odrzuceniu odpowiedzi modelu. Test workerd zaobserwował drugą rezerwację przed korektą i brak surowej treści poprzedniej odpowiedzi w instrukcji.
5. **Wydanie, 4 grudnia 2026.** Kandydat polecił „Fix only material correctness, security, or deployment blockers.” Uruchomiłem testy z produkcyjnym API, porównałem odpowiedzi ze źródłami i zmieniłem instrukcję ekstrakcji oraz klasyfikacji po wykryciu dwóch konkretnych błędów.

## Błędy AI i poprawki

- Pierwsze sprawdzenie plików użyło w pętli nazwy `path`, która w zsh modyfikuje `PATH`. Po zmianie nazwy zmiennej ponowne sprawdzenie potwierdziło dostępność narzędzi Pythona i początkowy brak obu załączników w folderze projektu.
- Pierwszy typecheck wykazał, że PDF.js 6.5 nie eksportuje `TextContent` z głównego modułu, a deklaracja konstruktora `PDFWorker` nie przyjmuje `Worker`. Typ tekstu wyprowadzono z sygnatury `getTextContent`, a port przekazano przez typowaną metodę `PDFWorker.create`. Typecheck i rzeczywisty worker w Playwright przeszły ponownie.
- Niepoprawny stan licznika wywołał wyjątki Zod po stronie RPC i błąd testów workerd pomimo poprawnych asercji. Licznik zwraca teraz jawny stan niedostępności, a wywołanie modelu pozostaje zablokowane. Ponowny Vitest przeszedł bez wyjątków nieobsłużonych.
- Pierwsza analiza umowy pominęła część kwot brutto i VAT, a model sklasyfikował angielski raport jako umowę. Kolejne wersje instrukcji dodawały definicje typów i wyraźniej wymagały oddzielnych kwot. W kilku próbach osiągnięto limit czasu. Przywróciłem wersję, która zwróciła poprawny schemat dla wszystkich czterech dokumentów, i zapisałem pozostałe ograniczenia. Dane źródłowe i wynik dokumentu rekrutera przechowywano lokalnie na potrzeby sprawdzenia.

## Weryfikacja i zrozumienie kodu

Podczas przeglądu warto prześledzić `src/lib/extract-pdf.ts`, `worker/handler.ts`, `worker/quota.ts` i `shared/analysis.ts`. To granice odczytu pliku, zgody, limitów kosztu i eksportu. Wyniki poleceń, lokalna weryfikacja załącznika i stan publikacji są w [dzienniku prac](docs/worklog.md).
