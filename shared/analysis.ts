import { z } from 'zod';
import { CURRENCY_CODES, LANGUAGE_CODES } from './iso-codes';
import { fileNameSchema, pageCountSchema } from './request';

const documentType = z.enum(['faktura', 'umowa', 'oferta', 'raport', 'inne']);
const text = z.string().min(1).max(400);
const metadataSchema = z.strictObject({
  language: z.string().length(2).nullable(),
  type: documentType,
  title: text.nullable(),
  date: z.string().length(10).nullable(),
});

export const modelShape = z.strictObject({
  document: metadataSchema,
  summary: z.string().min(1).max(2_000),
  keyPoints: z.array(text).max(7),
  entities: z.strictObject({
    organizations: z.array(text).max(80),
    people: z.array(text).max(80),
  }),
  amounts: z
    .array(
      z.strictObject({
        value: z.number(),
        currency: z.string().length(3),
        context: text,
      }),
    )
    .max(80),
  dates: z.array(z.strictObject({ date: z.string().length(10), context: text })).max(80),
  keywords: z.array(z.string().min(1).max(120)).max(35),
});

const exportShape = modelShape.extend({
  document: z.strictObject({
    fileName: fileNameSchema,
    pages: pageCountSchema,
    ...metadataSchema.shape,
  }),
});

type ModelFields = z.infer<typeof modelShape>;
const calendarDate = z.iso.date().refine((value) => !value.startsWith('0000-'));

function sentenceCount(summary: string, language: string | null): number {
  const segmenter = new Intl.Segmenter(language ?? 'pl', { granularity: 'sentence' });
  return [...segmenter.segment(summary)].filter(({ segment }) => /[\p{L}\p{N}]/u.test(segment))
    .length;
}

function validateContent(value: ModelFields, context: z.RefinementCtx): void {
  const { document, summary, keyPoints, entities, amounts, dates, keywords } = value;
  if (document.language !== null && !LANGUAGE_CODES.has(document.language)) {
    context.addIssue({
      code: 'custom',
      path: ['document', 'language'],
      message: 'ISO 639-1 required',
    });
  } else {
    const count = sentenceCount(summary, document.language);
    if (count < 3 || count > 5) {
      context.addIssue({ code: 'custom', path: ['summary'], message: 'Expected 3–5 sentences' });
    }
  }
  if (document.date !== null && !calendarDate.safeParse(document.date).success) {
    context.addIssue({
      code: 'custom',
      path: ['document', 'date'],
      message: 'Invalid calendar date',
    });
  }
  for (const [index, amount] of amounts.entries()) {
    if (!CURRENCY_CODES.has(amount.currency)) {
      context.addIssue({
        code: 'custom',
        path: ['amounts', index, 'currency'],
        message: 'ISO 4217 required',
      });
    }
  }
  for (const [index, item] of dates.entries()) {
    if (!calendarDate.safeParse(item.date).success) {
      context.addIssue({
        code: 'custom',
        path: ['dates', index, 'date'],
        message: 'Invalid calendar date',
      });
    }
  }
  const normalizedPoints = keyPoints.map((point) => point.normalize('NFKC').trim().toLowerCase());
  if (keyPoints.length < 3) {
    context.addIssue({
      code: 'custom',
      path: ['keyPoints'],
      message: 'Expected at least 3 key points',
    });
  }
  if (new Set(normalizedPoints).size !== keyPoints.length) {
    context.addIssue({
      code: 'custom',
      path: ['keyPoints'],
      message: 'Expected distinct key points',
    });
  }
  const values = [
    summary,
    ...keyPoints,
    ...entities.organizations,
    ...entities.people,
    ...keywords,
    ...amounts.map((amount) => amount.context),
    ...dates.map((item) => item.context),
  ];
  if (document.title !== null) values.push(document.title);
  if (values.some((entry) => !entry.trim())) {
    context.addIssue({ code: 'custom', message: 'Expected non-blank text' });
  }
}

export const modelSchema = modelShape.superRefine(validateContent);
export const analysisSchema = exportShape.superRefine(validateContent);
export type Analysis = z.infer<typeof analysisSchema>;

export function serializeAnalysis(value: Analysis) {
  return JSON.stringify(analysisSchema.parse(value), null, 2);
}
