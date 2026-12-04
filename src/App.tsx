import { AnalysisResult } from './components/AnalysisResult';
import { Icon } from './components/Icon';
import { PrivacyPanel } from './components/PrivacyPanel';
import { UploadPanel } from './components/UploadPanel';
import { useDocumentAnalysis } from './lib/use-document-analysis';

export default function App() {
  const controls = useDocumentAnalysis();
  const { state } = controls;

  return (
    <>
      <a className="skip-link" href="#glowna">
        Przejdź do treści
      </a>
      <header className="site-header">
        <div className="shell header-inner">
          <span className="brand">
            <span className="brand-mark">
              <Icon name="file" size={21} />
            </span>{' '}
            PDF Insight
          </span>
          <a className="header-link" href="#prywatnosc">
            <Icon name="shield" size={17} /> Prywatność
          </a>
        </div>
      </header>

      <main className="shell main" id="glowna" tabIndex={-1}>
        <div className="intro">
          <h1>Analiza dokumentu PDF</h1>
          <p>
            Wczytaj dokument, aby zobaczyć podsumowanie, najważniejsze informacje i dane gotowe do
            pobrania w JSON.
          </p>
        </div>

        <div className="workspace">
          <UploadPanel {...controls} />
          <PrivacyPanel />
        </div>

        {state.kind === 'success' && (
          <AnalysisResult result={state.result} request={state.document} json={state.json} />
        )}
      </main>
    </>
  );
}
