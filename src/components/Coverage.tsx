import type { AnalysisRequest } from '../../shared/request';
import { Icon } from './Icon';

export function Coverage({
  document,
  showComplete = false,
}: {
  document: AnalysisRequest;
  showComplete?: boolean;
}) {
  const { noTextPages, pages, pageTexts } = document;
  const coverage = `Odczytano ${pageTexts.length} z ${pages} ${pages === 1 ? 'strony' : 'stron'}`;
  if (!noTextPages.length) {
    return showComplete ? (
      <p className="coverage coverage--complete">
        <Icon name="check" size={17} />
        {coverage}
      </p>
    ) : null;
  }

  const numbers = noTextPages.join(', ');
  return (
    <div className="notice notice--warning" role="status">
      <Icon name="alert" />
      <div>
        <strong>{coverage}</strong>
        <p>
          {noTextPages.length === 1
            ? `Brak odczytanego tekstu na stronie ${numbers}.`
            : `Brak odczytanego tekstu na stronach ${numbers}.`}{' '}
          Analiza jest niepełna i obejmuje tylko odczytane strony.
        </p>
      </div>
    </div>
  );
}
