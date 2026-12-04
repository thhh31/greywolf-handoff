import { useEffect, useRef } from 'react';
import type { Analysis } from '../../shared/analysis';
import type { AnalysisRequest } from '../../shared/request';
import { Coverage } from './Coverage';
import { Icon } from './Icon';

const labels = {
  faktura: 'Faktura',
  umowa: 'Umowa',
  oferta: 'Oferta',
  raport: 'Raport',
  inne: 'Inny dokument',
};
const number = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 20 });
const languages = new Intl.DisplayNames(['pl'], { type: 'language' });

function DateLabel({ value }: { value: string }) {
  return <time dateTime={value}>{value.split('-').reverse().join('.')}</time>;
}

function NoData({ children }: { children: string }) {
  return <p className="no-data">{children}</p>;
}

function download(json: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${fileName.replace(/\.pdf$/iu, '') || 'dokument'}-analiza.json`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export function AnalysisResult({
  result,
  request,
  json,
}: {
  result: Analysis;
  request: AnalysisRequest;
  json: string;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { document, summary, keyPoints, entities, amounts, dates, keywords } = result;

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <section className="result" aria-labelledby="result-title">
      <div className="result-title">
        <div>
          <h2 id="result-title" ref={heading} tabIndex={-1}>
            Wynik analizy
          </h2>
          <p dir="auto">{document.title ?? document.fileName}</p>
        </div>
        <button
          className="button button--primary"
          type="button"
          onClick={() => download(json, document.fileName)}
        >
          <Icon name="download" size={18} /> Pobierz JSON
        </button>
      </div>
      <Coverage document={request} showComplete />

      <div className="result-grid result-grid--summary">
        <section className="card result-card" aria-labelledby="summary-title">
          <h3 id="summary-title">Podsumowanie</h3>
          <p className="summary" dir="auto" lang={document.language ?? undefined}>
            {summary}
          </p>
          <h4>Najważniejsze informacje</h4>
          <ul className="points" lang={document.language ?? undefined}>
            {keyPoints.map((point) => (
              <li key={point} dir="auto">
                {point}
              </li>
            ))}
          </ul>
        </section>
        <section className="card result-card" aria-labelledby="metadata-title">
          <h3 id="metadata-title">
            <Icon name="file" /> Informacje o dokumencie
          </h3>
          <dl className="metadata">
            <div>
              <dt>Rodzaj</dt>
              <dd>
                <span className="type-label">{labels[document.type]}</span>
              </dd>
            </div>
            <div>
              <dt>Język</dt>
              <dd>{document.language ? languages.of(document.language) : 'Nieustalony'}</dd>
            </div>
            <div>
              <dt>Data dokumentu</dt>
              <dd>{document.date ? <DateLabel value={document.date} /> : 'Brak danych'}</dd>
            </div>
            <div>
              <dt>Liczba stron</dt>
              <dd>{document.pages}</dd>
            </div>
            <div>
              <dt>Nazwa pliku</dt>
              <dd dir="auto">{document.fileName}</dd>
            </div>
          </dl>
        </section>
      </div>

      <div className="result-grid">
        <section className="card result-card" aria-labelledby="amount-title">
          <h3 id="amount-title">
            <Icon name="coins" /> Kwoty
          </h3>
          {amounts.length ? (
            <ul className="fact-list">
              {amounts.map(({ value, currency, context }, index) => (
                <li key={index}>
                  <strong>
                    {number.format(value)} <span className="currency">{currency}</span>
                  </strong>
                  <span dir="auto" lang={document.language ?? undefined}>
                    {context}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <NoData>Brak kwot w odczytanym tekście.</NoData>
          )}
        </section>
        <section className="card result-card" aria-labelledby="date-title">
          <h3 id="date-title">
            <Icon name="calendar" /> Daty
          </h3>
          {dates.length ? (
            <ul className="fact-list">
              {dates.map(({ date, context }, index) => (
                <li key={index}>
                  <strong>
                    <DateLabel value={date} />
                  </strong>
                  <span dir="auto" lang={document.language ?? undefined}>
                    {context}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <NoData>Brak dat w odczytanym tekście.</NoData>
          )}
        </section>
        <section className="card result-card" aria-labelledby="entities-title">
          <h3 id="entities-title">
            <Icon name="users" /> Organizacje i osoby
          </h3>
          <h4>Organizacje</h4>
          {entities.organizations.length ? (
            <ul className="entity-list">
              {entities.organizations.map((name, index) => (
                <li key={index} dir="auto">
                  {name}
                </li>
              ))}
            </ul>
          ) : (
            <NoData>Brak wymienionych organizacji.</NoData>
          )}
          <h4>Osoby</h4>
          {entities.people.length ? (
            <ul className="entity-list">
              {entities.people.map((name, index) => (
                <li key={index} dir="auto">
                  {name}
                </li>
              ))}
            </ul>
          ) : (
            <NoData>Brak wymienionych osób.</NoData>
          )}
        </section>
        <section className="card result-card" aria-labelledby="keywords-title">
          <h3 id="keywords-title">
            <Icon name="tag" /> Słowa kluczowe
          </h3>
          {keywords.length ? (
            <ul className="keywords" lang={document.language ?? undefined}>
              {keywords.map((word, index) => (
                <li key={index} dir="auto">
                  {word}
                </li>
              ))}
            </ul>
          ) : (
            <NoData>Brak słów kluczowych.</NoData>
          )}
        </section>
      </div>

      <details className="card json-card">
        <summary>
          <span>
            <Icon name="code" /> Podgląd JSON
          </span>
          <Icon name="chevron" size={18} />
        </summary>
        <pre tabIndex={0} aria-label="Zawartość JSON">
          <code>{json}</code>
        </pre>
      </details>
    </section>
  );
}
