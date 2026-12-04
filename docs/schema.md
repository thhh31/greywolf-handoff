# Required JSON contract (brief section 04)

Exact keys; may add fields but cannot remove required ones.

```json
{
  "document": {
    "fileName": "umowa.pdf",
    "pages": 4,
    "language": "pl",
    "type": "umowa",
    "title": "Umowa serwisowa",
    "date": "2026-09-01"
  },
  "summary": "Umowa określa zasady…",
  "keyPoints": ["Okres umowy 12 mies."],
  "entities": {
    "organizations": ["Przykład sp. z o.o."],
    "people": []
  },
  "amounts": [
    {"value": 12500.00, "currency": "PLN", "context": "wynagrodzenie"}
  ],
  "dates": [
    {"date": "2026-10-01", "context": "termin płatności"}
  ],
  "keywords": ["serwis", "SLA"]
}
```

Brief's sample arrays show abbreviated examples; actual summary 3–5 sentences and keyPoints 3–7. Missing info = null or [], no guesses. ISO 639-1 language, ISO 4217 currency, ISO 8601 dates, document type enum faktura|umowa|oferta|raport|inne. Document-language values except schema codes/enums.

## Proposed implementation contract
- Zod shared strict schema; validate every required field, finite number amounts, positive integer pages, actual valid ISO calendar date (YYYY-MM-DD, not merely regex), ISO 639-1/4217 code allowlist (current supported set, not arbitrary 2/3 letters). All arrays required; can be empty for missing facts. document.date nullable; document.title nullable when not stated (interpretation of brief's missing-info rule). language if undeterminable null rather than guessing; confirm with human. document.type inne when no clear category. Don't invent date from filename/footer or secondary annex.
- Summary 3–5 sentences (evaluate via Intl.Segmenter with document language and manual checks; abbreviations can complicate naive regex). 3–7 distinct grounded keyPoints where source supports them; if document has too little information, fail explicitly or obtain approved sparse-document policy; don't invent to reach count.
- Keep amount context distinguish total, net/gross, VAT, recurring rates, deposits, penalties, proposed/actual; do not sum across currencies or merge unrelated values. Dates include context; deduplicate exact equivalent entries, not distinct contexts. Preserve names and spelling, avoid irrelevant contacts/IDs.
- Model analysis schema excludes fileName/pages; server reconstructs from validated metadata. Optional evidence page IDs/quotes can be included as an extension if validated against actual extracted pages, but not fabricated. Missing-page warning generated from extraction, never model discretion.
- Client schema validates full response again before display/export. Same validated object used for JSON preview and download; no transformation that drops fields.
- On invalid provider output (malformed JSON, invalid schema, unacceptable missing fields), make at most one explicit additional attempt, same untrusted document and safe schema correction instruction, not raw untrusted completion as system. Reserve quota per invocation; no retry on auth, rate limit, storage failure, timeout or provider unavailable. Both attempts within total deadline. On second failure show Polish error with user retry action. Document actual behavior.
