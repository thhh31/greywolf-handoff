# PDF Insight

Wczytaj PDF, sprawdź podsumowanie i pobierz uporządkowane dane w JSON. Interfejs jest po polsku, a treść analizy zachowuje dominujący język dokumentu. Projekt powstał w ramach zadania rekrutacyjnego Greywolf Group.

**Demo** [thhh31.github.io/greywolf-handoff](https://thhh31.github.io/greywolf-handoff/)

![Wynik analizy niezależnej faktury testowej z ostrzeżeniem o stronie bez tekstu](docs/screenshot.png)

Zrzut przedstawia aplikację uruchomioną lokalnie z deterministyczną odpowiedzią testową.

## Uruchomienie lokalne

Wymagany jest Node 22.23.5 z npm 10.9.9. Po `npm ci` uruchom te polecenia w dwóch terminalach.

```sh
npm run dev:local-api
npm run dev
```

Otwórz [aplikację lokalną](http://127.0.0.1:5173/) i wczytaj na przykład `tests/fixtures/mixed-scan.pdf` lub `tests/fixtures/report-en.pdf`. Lokalny Worker używa prawdziwego API i lokalnego SQLite z odpowiedziami testowymi dla tych dokumentów. Produkcyjny Worker używa wyłącznie powiązania Workers AI.

`VITE_API_URL` wskazuje publiczny origin API, a `VITE_BASE_PATH` określa ścieżkę aplikacji. Lokalne wartości pokazuje `.env.example`. `DEMO_ENABLED`, `DEMO_EXPIRES_AT` i `ALLOWED_ORIGIN` konfigurują Workera. `IP_HASH_KEY` i jednorazowy `QUOTA_INIT_TOKEN` to sekrety Workera.

## Przepływ danych

1. `src/lib/extract-pdf.ts` sprawdza plik i odczytuje każdą stronę w osobnym workerze PDF.js. Vite dołącza moduł workera wraz z zasobami pod ścieżką `/greywolf-handoff/`. Strony bez użytecznego tekstu są wyświetlane osobno.
2. Po zgodzie przeglądarka wysyła tekst, numery stron i bezpieczną nazwę pliku do `POST /api/analyze`. Worker sprawdza origin i rozmiar przesyłanych bajtów. Kontrola originu ogranicza dostęp w przeglądarce, a limity kosztu obejmują każde wywołanie modelu. Do Gemma 4 trafia tekst z numerami stron. Treść PDF jest przekazywana jako dane, z osobną instrukcją systemową i bez narzędzi wykonawczych. [Zasady danych Workers AI](https://developers.cloudflare.com/workers-ai/platform/data-usage/)
3. `worker/quota.ts` rezerwuje koszt przed każdą próbą w jednym obiekcie Durable Object z SQLite. Błędne dane modelu mogą uruchomić jedną dodatkową próbę, jeśli pozostał czas i budżet. Niepewne zakończenie zatrzymuje rezerwację kosztu i utrzymuje zajęty slot do pięciu minut od rezerwacji. [Durable Objects](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/)
4. `shared/analysis.ts` sprawdza dokładny kontrakt JSON po stronie API i w przeglądarce. API ustawia nazwę pliku i liczbę stron na podstawie zweryfikowanego żądania. Podgląd i plik do pobrania korzystają z tego samego wyniku. Stan sesji pozostaje w pamięci strony.

## Limity i jakość

- 10 MB (10 000 000 bajtów), 80 stron i 80 000 znaków odczytanego tekstu. API przyjmuje do 256 KiB i stosuje konserwatywną granicę 96 000 tokenów wejścia wraz z instrukcją i schematem. Limit wyjścia to 2048 tokenów, a czas API to 27 sekund. Przekroczenie limitu kończy analizę komunikatem.
- Trzy analizy na IP w minucie UTC, dziesięć na IP dziennie i dwie aktywne rezerwacje globalnie. Każda próba modelu wlicza się do limitów 40 wywołań i 8000 neuronów dziennie UTC oraz 640 wywołań i 128 000 neuronów w całym okresie demo. Rezerwacja uwzględnia rzeczywisty rozmiar żądania i pełny limit wyjścia. Opublikowany limit Workers AI Free to 10 000 neuronów na dobę, współdzielonych przez konto. [Cennik Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/)
- Aplikacja odczytuje warstwę tekstową. Dokument bez odczytanych stron wymaga kopii z tekstem. Formularz informuje o ograniczonej analizie, jeśli część stron jest pusta lub zawiera wyłącznie obraz. Układ tabel i kolumn może różnić się od kolejności tekstu w pliku.
- Walidacja sprawdza format i liczność. Rzeczywista analiza syntetycznego PDF-u z trzema stronami trwała 13,12 s w publicznym teście. Część ponownych prób osiągnęła limit czasu API. W bieżącej wersji model pominął niektóre kwoty w umowie testowej i błędnie oznaczył angielski raport jako umowę. OCR, historia i podział długich dokumentów pozostają poza tym zakresem. [Wyniki oceny](docs/worklog.md#final-gemma-4-evaluation)

## Testy

```sh
npm ci
npm run lint
npm run format:check
npm run typecheck
npm test
npx playwright install chromium
npm run test:browser
npm run build
npm run worker:build
```

Vitest sprawdza kontrakt, walidację API i transakcje lokalnego Durable Object. Playwright sprawdza aplikację wraz z PDF.js, lokalnym Workerem i pobieraniem pliku. Zestawy testowe działają bez konta Cloudflare. Dokumenty i generator opisuje [specyfikacja fikstur](evals/synthetic-fixtures.md). Wyniki i stan akceptacji znajdują się w [dzienniku prac](docs/worklog.md).

## Konfiguracja wdrożenia

Frontend działa na GitHub Pages, a API na Cloudflare Workers Free pod adresem `https://pdf-insight.sudvasil8.workers.dev`. Wygaśnięcie analiz ustawiono na 19 grudnia 2026 o 00:00 UTC.

1. Potwierdź dostęp do stałego konta **Cloudflare Workers Free**, zapas dziennego limitu Workers AI i poddomenę `workers.dev`. Do pierwszego wdrożenia potrzebny jest członek konta z uprawnieniem do tworzenia Workerów. Uruchom `npx wrangler login --use-keyring`, potwierdź OAuth w przeglądarce i sprawdź konto przez `npx wrangler whoami`. Przy wielu kontach wskaż zatwierdzony `CLOUDFLARE_ACCOUNT_ID`. [Uwierzytelnianie](https://developers.cloudflare.com/workers/wrangler/commands/general/#login) · [Uprawnienia](https://developers.cloudflare.com/workers/authorization/workers/) · [Domena](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)
2. Po zatwierdzeniu zasobów uruchom `npx wrangler deploy` z głównego katalogu. Konfiguracja publikuje wyłączony Worker i tworzy przestrzeń SQLite. Ustaw `IP_HASH_KEY` i `QUOTA_INIT_TOKEN` w Workera przez `npx wrangler secret put NAZWA`, z osobnymi, losowymi wartościami (np. `openssl rand -hex 32`). Wywołaj `POST /internal/initialize-quota` z nagłówkiem `Authorization: Bearer …` na rzeczywistym originie Workera. Oczekiwany status to `204`. Wywołanie nie zeruje istniejącego licznika. Po udanej inicjalizacji usuń jednorazowy sekret przez `npx wrangler secret delete QUOTA_INIT_TOKEN`. Workers AI korzysta z powiązania `AI` wewnątrz Workera. [Sekrety Workera](https://developers.cloudflare.com/workers/configuration/secrets/) · [Polecenia wdrożenia](https://developers.cloudflare.com/workers/wrangler/commands/workers/#deploy)
3. Po osobnej zgodzie na inferencję ustaw termin UTC co najmniej 14 dni od zgłoszenia i włącz Worker poleceniem `npx wrangler deploy --var DEMO_ENABLED:true "DEMO_EXPIRES_AT:$PDF_INSIGHT_DEMO_EXPIRY"`, gdzie zmienna zawiera zatwierdzony czas wygaśnięcia w formacie ISO 8601. Przetestuj zatwierdzone dokumenty z rzeczywistym modelem i sprawdź czas, fakty, liczbę prób w nagłówku `X-Analysis-Attempts` oraz użycie z panelu Workers AI. Przy kolejnych wdrożeniach przekaż te same wartości i zachowaj bieżącą przestrzeń Durable Object.
4. W publicznym repozytorium `thhh31/greywolf-handoff` z domyślną gałęzią `main` wybierz GitHub Actions w ustawieniach Pages. W **Secrets and variables → Actions → Variables** dodaj `VITE_API_URL` z originem HTTPS Workera. Workflow sprawdza kod i testy przed wysłaniem `dist`, a publikację wykonuje osobne zadanie. Po wdrożeniu sprawdź adres Pages jako nowy odwiedzający. [Konfiguracja Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [Zmienne Actions](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-variables)

Podczas okna oceny kandydat sprawdza dostępność demo i liczniki Workers AI. Wygaśnięcie zatrzyma nowe analizy, a wcześniejszym wyłącznikiem jest wdrożenie z `DEMO_ENABLED=false`. Publiczna usługa może odmówić analizy po wyczerpaniu limitu. Formularz rekrutacyjny składa kandydat.
