import { useRef, useState } from 'react';
import type { DragEvent } from 'react';
import type { useDocumentAnalysis } from '../lib/use-document-analysis';
import { Coverage } from './Coverage';
import { Icon } from './Icon';

type AnalysisControls = ReturnType<typeof useDocumentAnalysis>;
const plural = new Intl.PluralRules('pl');

function pageLabel(count: number) {
  const form = plural.select(count);
  if (form === 'one') return '1 strona';
  return `${count} ${form === 'few' ? 'strony' : 'stron'}`;
}

function sizeLabel(size: number): string {
  const number = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 1 });
  if (size >= 1_000_000) return `${number.format(size / 1_000_000)} MB`;
  if (size >= 1_000) return `${number.format(size / 1_000)} kB`;
  return `${size} B`;
}

export function UploadPanel({
  state,
  consent,
  setConsent,
  select,
  submit,
  clear,
}: AnalysisControls) {
  const picker = useRef<HTMLInputElement>(null);
  const chooseButton = useRef<HTMLButtonElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const file = 'file' in state ? state.file : undefined;
  const extracted = 'document' in state ? state.document : undefined;
  const busy = state.kind === 'parsing' || state.kind === 'analyzing';
  const isError = state.kind === 'file-error' || state.kind === 'analysis-error';
  const label = state.kind === 'analysis-error' ? 'Ponów analizę' : 'Przeanalizuj dokument';

  function drop(event: DragEvent) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    void select(event.dataTransfer.files);
  }

  return (
    <section className="card upload-card" aria-labelledby="upload-title">
      <div className="card-heading">
        <h2 id="upload-title">Dokument do analizy</h2>
        <span className="file-limit">PDF · do 10 MB</span>
      </div>

      <input
        ref={picker}
        type="file"
        accept="application/pdf,.pdf"
        aria-label="Plik PDF"
        hidden
        onChange={(event) => {
          if (event.currentTarget.files) void select([...event.currentTarget.files]);
          event.currentTarget.value = '';
        }}
      />

      <div
        className={`drop-zone${dragging ? ' drop-zone--active' : ''}${file ? ' drop-zone--selected' : ''}`}
        onDragOver={(event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = 'copy';
        }}
        onDragEnter={(event) => {
          event.preventDefault();
          dragDepth.current += 1;
          setDragging(true);
        }}
        onDragLeave={() => {
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (dragDepth.current === 0) setDragging(false);
        }}
        onDrop={drop}
      >
        {file ? (
          <div className="file-row">
            <span className="icon-tile">
              <Icon name="file" size={23} />
            </span>
            <div className="file-row__title">
              <strong dir="auto">{file.name}</strong>
              <span>
                {sizeLabel(file.size)}
                {extracted ? ` · ${pageLabel(extracted.pages)}` : ''}
              </span>
            </div>
            <button
              type="button"
              className="icon-button"
              aria-label="Usuń plik"
              onClick={() => {
                clear();
                chooseButton.current?.focus();
              }}
            >
              <Icon name="close" size={19} />
            </button>
          </div>
        ) : (
          <>
            <span className="icon-tile icon-tile--upload">
              <Icon name="upload" size={25} />
            </span>
            <p className="drop-title">Przeciągnij i upuść plik PDF</p>
          </>
        )}
        <button
          ref={chooseButton}
          type="button"
          className={file ? 'button button--text' : 'button button--secondary'}
          onClick={() => picker.current?.click()}
        >
          {file ? 'Zmień plik' : 'Wybierz plik'}
        </button>
      </div>

      {extracted && state.kind !== 'success' && <Coverage document={extracted} />}

      {isError && (
        <div className="notice notice--error" role="alert">
          <Icon name="alert" />
          <p>{state.message}</p>
        </div>
      )}

      {state.kind !== 'success' && (
        <>
          <label className={`consent${!extracted ? ' consent--waiting' : ''}`}>
            <input
              type="checkbox"
              aria-describedby="consent-note"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              disabled={!extracted || busy}
            />
            <span>
              Zgadzam się na przesłanie odczytanego tekstu do Cloudflare Workers AI w celu analizy.
            </span>
          </label>
          <p className="consent-note" id="consent-note">
            Wybieraj dokumenty niepoufne, których treść możesz udostępnić.
          </p>
          <div className="upload-actions">
            <button
              type="button"
              className="button button--primary"
              onClick={() => void submit()}
              disabled={!consent || busy || !extracted}
            >
              {state.kind === 'analyzing' ? (
                <>
                  <span className="spinner" /> Analizowanie…
                </>
              ) : (
                <>
                  {label}
                  <Icon name="arrow" size={17} />
                </>
              )}
            </button>
            <span className="action-status" role="status">
              {state.kind === 'parsing' && 'Odczytywanie PDF…'}
              {state.kind === 'ready' && 'Plik jest gotowy do analizy.'}
              {state.kind === 'analyzing' && 'Trwa przygotowywanie wyniku.'}
            </span>
          </div>
        </>
      )}
    </section>
  );
}
