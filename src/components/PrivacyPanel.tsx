import { Icon } from './Icon';

export function PrivacyPanel() {
  return (
    <aside className="privacy-card" id="prywatnosc" aria-labelledby="privacy-title" tabIndex={-1}>
      <div className="privacy-title">
        <span className="privacy-mark">
          <Icon name="shield" size={24} />
        </span>
        <h2 id="privacy-title">Jak przetwarzamy PDF</h2>
      </div>
      <dl className="privacy-list">
        <div>
          <Icon name="file" size={18} />
          <div>
            <dt>Plik pozostaje na urządzeniu</dt>
            <dd>Przeglądarka odczytuje warstwę tekstową PDF.</dd>
          </div>
        </div>
        <div>
          <Icon name="scan" size={18} />
          <div>
            <dt>Analiza po wyrażeniu zgody</dt>
            <dd>
              Cloudflare Workers AI otrzymuje tekst i numery stron. Strony bez tekstu są pomijane.
            </dd>
          </div>
        </div>
        <div>
          <Icon name="code" size={18} />
          <div>
            <dt>Wynik do pobrania</dt>
            <dd>
              Aplikacja nie zapisuje PDF-ów ani wyników. JSON możesz pobrać na swoje urządzenie.
            </dd>
          </div>
        </div>
      </dl>
      <p className="privacy-note">
        Cloudflare przetwarza treść przez czas obsługi żądania, z wyjątkami dotyczącymi prawa i
        bezpieczeństwa.
      </p>
      <a
        className="policy-link"
        href="https://developers.cloudflare.com/workers-ai/platform/data-usage/"
        target="_blank"
        rel="noreferrer"
      >
        Zasady przetwarzania danych Cloudflare <span aria-hidden="true">↗</span>
      </a>
    </aside>
  );
}
