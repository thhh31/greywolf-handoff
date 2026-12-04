import { z } from 'zod';
import { MAX_PAGES, MAX_TEXT_CHARS } from './limits';

const MAX_FILE_NAME_LENGTH = 160;

export function sanitizeFileName(name: string): string {
  const cleaned = (name.split(/[/\\]/u).at(-1) ?? '')
    .normalize('NFC')
    .replace(/[\p{Cc}\p{Cf}\p{Cs}<>:"|?*]/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();
  const bounded = [...cleaned].slice(0, MAX_FILE_NAME_LENGTH).join('').trimEnd();
  return bounded && !/^\.+$/u.test(bounded) ? bounded : 'dokument.pdf';
}

export const fileNameSchema = z
  .string()
  .max(MAX_FILE_NAME_LENGTH * 2)
  .refine((name) => sanitizeFileName(name) === name, 'Expected a normalized file name');
export const pageCountSchema = z.number().int().min(1).max(MAX_PAGES);

export function hasReadableText(text: string): boolean {
  return /[\p{L}\p{N}]/u.test(text);
}

export const requestSchema = z
  .strictObject({
    fileName: fileNameSchema,
    pages: pageCountSchema,
    pageTexts: z
      .array(
        z.strictObject({
          pageNumber: pageCountSchema,
          text: z.string().min(1).max(MAX_TEXT_CHARS),
        }),
      )
      .min(1)
      .max(MAX_PAGES),
    noTextPages: z.array(pageCountSchema).max(MAX_PAGES),
  })
  .refine(({ pages, pageTexts, noTextPages }) => {
    const numbers = [...pageTexts.map((page) => page.pageNumber), ...noTextPages];
    return (
      numbers.length === pages &&
      new Set(numbers).size === pages &&
      numbers.every((number) => number <= pages)
    );
  }, 'Expected each page to appear once')
  .refine(
    ({ pageTexts }) =>
      pageTexts.reduce((length, page) => length + page.text.length, 0) <= MAX_TEXT_CHARS &&
      pageTexts.every((page) => hasReadableText(page.text)),
    'Expected bounded, readable text',
  );

export type AnalysisRequest = z.infer<typeof requestSchema>;
