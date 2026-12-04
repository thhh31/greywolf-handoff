import { useEffect, useRef, useState } from 'react';
import { serializeAnalysis } from '../../shared/analysis';
import type { Analysis } from '../../shared/analysis';
import { AnalysisError, errorMessages } from '../../shared/errors';
import { sanitizeFileName } from '../../shared/request';
import type { AnalysisRequest } from '../../shared/request';
import { analyze } from '../api/analyze';
import { extractPdf, PdfError } from './extract-pdf';

type FileInfo = { name: string; size: number };
type ReadyFile = { file: FileInfo; document: AnalysisRequest };

export type State =
  | { kind: 'empty' }
  | { kind: 'parsing'; file: FileInfo }
  | { kind: 'file-error'; message: string }
  | (ReadyFile & { kind: 'ready' | 'analyzing' })
  | (ReadyFile & { kind: 'analysis-error'; message: string })
  | (ReadyFile & { kind: 'success'; result: Analysis; json: string });

export function useDocumentAnalysis() {
  const [state, setState] = useState<State>({ kind: 'empty' });
  const [consent, setConsent] = useState(false);
  const active = useRef<AbortController | null>(null);

  useEffect(() => () => active.current?.abort(), []);

  function clear() {
    active.current?.abort();
    active.current = null;
    setConsent(false);
    setState({ kind: 'empty' });
  }

  async function select(files: FileList | readonly File[]) {
    if (!files.length) return;
    clear();
    const selected = files[0];
    if (!selected || files.length !== 1) {
      setState({ kind: 'file-error', message: new PdfError('multiple').message });
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    const file = { name: sanitizeFileName(selected.name), size: selected.size };
    setState({ kind: 'parsing', file });
    try {
      const document = await extractPdf(selected, controller.signal);
      if (active.current === controller) setState({ kind: 'ready', file, document });
    } catch (error) {
      if (active.current === controller) {
        const message = error instanceof PdfError ? error.message : new PdfError('corrupt').message;
        setState({ kind: 'file-error', message });
      }
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  async function submit() {
    if (!consent || active.current || (state.kind !== 'ready' && state.kind !== 'analysis-error'))
      return;
    const { file, document } = state;
    const controller = new AbortController();
    active.current = controller;
    setState({ kind: 'analyzing', file, document });
    try {
      const result = await analyze(document, controller.signal);
      if (active.current === controller) {
        setState({ kind: 'success', file, document, result, json: serializeAnalysis(result) });
      }
    } catch (error) {
      if (active.current === controller) {
        const message = error instanceof AnalysisError ? error.message : errorMessages.unavailable;
        setState({ kind: 'analysis-error', file, document, message });
      }
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  return { state, consent, setConsent, select, submit, clear };
}
