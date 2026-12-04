# Product contract (proposed; approve at kickoff)

## Design goal
Fast, trustworthy document-to-JSON tool with Polish interface. One page: upload, clear disclosure and consent, progress, summary + key points, document metadata, people/organizations, amounts/dates, keywords, JSON preview/download. Show page coverage and warnings prominently. No sign-in or instructions required to use demo. No client-side provider secret or BYOK as primary flow.

## Architecture
React + Vite + TS + PDF.js + Zod + Vitest. Browser extracts per-page text with correct worker bundling, sends only text and sanitized filename/page count + coverage metadata after explicit user action. Backend API proxy (prefer Cloudflare Worker + Workers AI binding with free-tier compatible JSON-capable model and durable quota, or already available approved provider/host); verify current docs and model pricing/limits. Keep one backend and a shared schema, no DB except durable anonymous quota. Use actual available tools, not invented account access. No paid plan or deployment without approval.

## Prioritized acceptance
| ID | Brief | Observable result |
|---|---|---|
| A1 | F-01 MUST | Picker/drop keyboard-accessible; actual PDF validation, <=10 MB (10,000,000 bytes), bad/mislabeled/corrupt/password-protected/oversized cases handled. |
| A2 | F-02 MUST | Extract readable text page by page from real PDF.js, preserve page boundaries/table reading order as far as feasible; actual page count; no-text pages tracked. All-scan fails with useful Polish message if OCR not implemented. |
| A3 | F-03 MUST | 3–5 factual sentences in dominant document language; Polish for supplied mixed contract; no false validity or 1 PLN claims; missing text pages clearly flagged, not full coverage claim. |
| A4 | F-04 MUST | All exact keys validated on server and browser; metadata derived from actual upload/extraction; ISO codes/date rules; distinct monetary context (net/gross/currency/period); one retry for invalid model output only then error. |
| A5 | F-05 MUST | readable summary, sections, JSON preview and actual downloadable matching JSON; safe text, no markup. |
| A6 | F-06 MUST | empty, parsing, analyzing, success, failure and retry; clear timeout/limits; no stale results; no paid duplicate calls from rapid clicks. |
| A7 | F-07 MUST | GitHub Pages actual /repo/ route, worker and assets load, public demo can analyze arbitrary supported PDFs through real backend; no login or mock fallback. |
| A8 | standards | TS strict, ESLint/Prettier, Vitest, lockfile, component/lib/api structure, multiple logical commits, Actions lint/typecheck/test/build then Pages deploy. |
| A9 | security | Key only backend, exact origin allowlist, actual body size caps, durable rate + daily/global provider budget, no document persistence/logging, clear consent, prompt injection eval, plain text. |
| A10 | UX | 360px responsive, keyboard/focus, contrast, Polish messages and result sections, long content readable, useful errors. |
| A11 | delivery | Real browser + actual model smoke, provided 12-page file + unrelated PDF, actual latency measured against <30s target, actual CI and Pages URL verified, 14-day operating/revocation plan; no claim of future uptime. |
| A12 | handoff | README demo/screenshot/architecture/decisions/local/env/limitations; AI_LOG actual 3–5 prompts + mistakes/corrections; candidate can explain code. |

## Scope choices
- F-08 if necessary for supported input length: first try single bounded document context fitting model limit and actual 12-page fixture. No truncation. Only add bounded chunks + one merge if needed and within deadline/cost. If deferred, reject too-large extracted text with explicit error and document max pages/chars/tokens.
- F-09 deferred by default (privacy); results only memory until refresh. F-10 optional: detect page 11 and warn; no OCR unless P0 works and enough time.
- Treat annex/invoice as attached sections, classify overall file as umowa, not invoice. Do not invent combined contract total, exchange currencies or infer amended terms from unread scan. Preserve net/gross, monthly/yearly, quote/date context.
- Add optional top-level warnings and page coverage metadata if approved; exact required keys retained. Display coverage even if outside exported schema; choose explicit format before implementation.
- No hallucination guarantees: strict schema ≠ factual truth; evaluate and ground in source text, optional evidence page references validated against submitted pages. No external tools, browsing or actions available to LLM.

## Proposed defaults
Public anonymous demo, one active analysis per UI, server body max 256 KiB and conservative max text chars 80,000 + max pages 80, subject to selected model context/token limits and actual fixture size. Total wall-clock deadline ~27s including one retry; use smaller sub-deadlines and no retry if time/budget insufficient. File size and extracted size are different controls. Candidate approves model, total/day per-IP quotas, estimated spend and shutdown date before real calls. Keep public demo live for 14 days from submission subject to free quotas; monitor availability, no unlimited spend.
