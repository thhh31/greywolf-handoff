import type { PDFDocumentLoadingTask, PDFPageProxy, PDFWorker } from 'pdfjs-dist';
import { withAbort } from '../../shared/abort';
import { MAX_FILE_BYTES, MAX_PAGES, MAX_TEXT_CHARS, PARSE_TIMEOUT_MS } from '../../shared/limits';
import { hasReadableText, sanitizeFileName } from '../../shared/request';
import type { AnalysisRequest } from '../../shared/request';

const messages = {
  type: 'Wybierz prawidłowy plik PDF.',
  size: 'Plik przekracza limit 10 MB. Wybierz mniejszy PDF.',
  pages: 'PDF ma więcej niż 80 stron. Wybierz krótszy dokument.',
  text: 'PDF zawiera zbyt dużo tekstu do jednej analizy. Wybierz krótszy dokument.',
  scan: 'Nie udało się odczytać tekstu z żadnej strony. Wybierz PDF z warstwą tekstową.',
  password: 'Ten PDF jest zabezpieczony hasłem. Wybierz odblokowaną kopię.',
  corrupt: 'Nie udało się odczytać pliku. Wybierz ponownie poprawny PDF.',
  timeout: 'Odczyt PDF trwał zbyt długo. Wybierz krótszy lub prostszy dokument.',
  multiple: 'Wybierz jeden PDF do analizy.',
} as const;

export class PdfError extends Error {
  constructor(public readonly code: keyof typeof messages) {
    super(messages[code]);
    this.name = 'PdfError';
  }
}

type TextPosition = { baseline: number; height: number };
type TextContent = Awaited<ReturnType<PDFPageProxy['getTextContent']>>;

async function extractPage(page: PDFPageProxy, remaining: number, signal: AbortSignal) {
  const stream: ReadableStream<TextContent> = page.streamTextContent();
  const reader = stream.getReader();
  const parts: string[] = [];
  let length = 0;
  let previous: TextPosition | undefined;
  let lineBreak = false;

  try {
    for (;;) {
      signal.throwIfAborted();
      const { done, value } = await withAbort(reader.read(), signal);
      if (done) break;

      for (const item of value.items) {
        if (!('str' in item)) continue;
        const words = item.str.trim();
        if (words) {
          const baseline: unknown = item.transform[5];
          const position =
            typeof baseline === 'number' && item.dir !== 'ttb'
              ? { baseline, height: item.height }
              : undefined;
          const differentLine =
            previous &&
            position &&
            Math.abs(position.baseline - previous.baseline) >
              Math.max(2, Math.min(position.height, previous.height) * 0.6);
          const segment = (parts.length ? (lineBreak || differentLine ? '\n' : ' ') : '') + words;
          length += segment.length;
          if (length > remaining) throw new PdfError('text');
          parts.push(segment);
          previous = position;
          lineBreak = false;
        }
        lineBreak ||= item.hasEOL;
      }
    }
  } catch (error) {
    void reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }
  return parts.join('');
}

export async function extractPdf(file: File, cancel: AbortSignal): Promise<AnalysisRequest> {
  if (file.size > MAX_FILE_BYTES) throw new PdfError('size');

  const signal = AbortSignal.any([cancel, AbortSignal.timeout(PARSE_TIMEOUT_MS)]);
  let loadingTask: PDFDocumentLoadingTask | undefined;
  let worker: PDFWorker | undefined;
  let port: Worker | undefined;
  try {
    const header = await withAbort(file.slice(0, 1024).text(), signal);
    if (!header.includes('%PDF-')) throw new PdfError('type');

    const [pdfjs, { default: workerUrl }, bytes] = await withAbort(
      Promise.all([
        import('pdfjs-dist'),
        import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
        file.arrayBuffer(),
      ]),
      signal,
    );
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    port = new Worker(workerUrl, { type: 'module' });
    worker = pdfjs.PDFWorker.create({ port });
    const assets = new URL(`${import.meta.env.BASE_URL}pdfjs/`, window.location.origin).href;
    loadingTask = pdfjs.getDocument({
      data: new Uint8Array(bytes),
      worker,
      cMapUrl: `${assets}cmaps/`,
      cMapPacked: true,
      standardFontDataUrl: `${assets}standard_fonts/`,
      wasmUrl: `${assets}wasm/`,
      iccUrl: `${assets}iccs/`,
      disableFontFace: true,
      useSystemFonts: false,
      stopAtErrors: true,
      enableXfa: false,
    });

    const pdf = await withAbort(loadingTask.promise, signal);
    if (pdf.numPages > MAX_PAGES) throw new PdfError('pages');
    const pageTexts: AnalysisRequest['pageTexts'] = [];
    const noTextPages: number[] = [];
    let remaining = MAX_TEXT_CHARS;
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      signal.throwIfAborted();
      const page = await withAbort(pdf.getPage(pageNumber), signal);
      const text = await extractPage(page, remaining, signal);
      page.cleanup();
      if (hasReadableText(text)) {
        pageTexts.push({ pageNumber, text });
        remaining -= text.length;
      } else {
        noTextPages.push(pageNumber);
      }
    }

    if (pageTexts.length === 0) throw new PdfError('scan');
    return { fileName: sanitizeFileName(file.name), pages: pdf.numPages, pageTexts, noTextPages };
  } catch (error) {
    cancel.throwIfAborted();
    if (signal.aborted) throw new PdfError('timeout');
    if (error instanceof PdfError) throw error;
    if (error instanceof Error && error.name === 'PasswordException')
      throw new PdfError('password');
    throw new PdfError('corrupt');
  } finally {
    if (loadingTask) {
      await withAbort(loadingTask.destroy(), signal).catch(() => undefined);
    }
    worker?.destroy();
    port?.terminate();
  }
}
