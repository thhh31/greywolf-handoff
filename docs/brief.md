# Greywolf Group — PDF Insight (source requirements)

Source: recruitment email "Zadanie rekrutacyjne – Vibe Coder | Greywolf Group", 3 Dec 2026, and six-page Brief_Vibe_Coder_PDF_Insight.pdf. Deadline 4 Dec 2026 09:30 Europe/Warsaw (24h after receipt as stated by sender). On-site Warsaw role. An extension is not assumed unless confirmed.

## Objective (p.1)
Build a web app that reads a PDF, produces a short summary and structured JSON. Public GitHub Pages demo. Definition of done: outsider opens demo without instructions, uploads their own PDF, sees summary and data within 30 seconds, downloads JSON matching schema.

## Scope (p.2)
F-01 MUST: drag/drop and file picker, PDF only, max 10 MB.
F-02 MUST: extract text layer.
F-03 MUST: summary 3–5 sentences in document language, no fabricated information.
F-04 MUST: required schema in section 04, validated before display.
F-05 MUST: readable result, JSON preview and download .json.
F-06 MUST: loading, error with retry, empty state.
F-07 MUST: public demo https://<user>.github.io/<repo>/.
F-08 SHOULD: split long documents into chunks and merge results.
F-09 SHOULD: last analyses saved locally in browser.
F-10 COULD: OCR for scans.

## Architecture (p.3)
React 18+ Vite, strict TS, GitHub Pages, GitHub Actions deploy, AI output validation e.g. Zod. Static React SPA calls backend proxy; provider key in server secrets. Backend free choice: Cloudflare Workers, Supabase Edge Functions, Vercel/Netlify Functions, own Node/Python server. Vite base /<repo>/, VITE_API_URL, HashRouter or 404.html if routing, pdf.js worker path.

## Schema (p.4)
See docs/schema.md. All listed keys required; additions permitted, removal prohibited. Missing info null or []; no guessing; ISO 8601 dates, ISO 4217 currencies. Keys English, values document language except enums/codes. Invalid AI response: one retry then error. Summary 3–5 sentences, keyPoints 3–7 items.

## Standards (p.5)
Code: strict TS, no type errors, ESLint + Prettier, no any or console.log, components/ lib/ api/.
Git/CI: Conventional Commits, multiple logical commits, Actions lint > build > deploy, .env.example in repo, .env never.
Security: provider key never frontend/Git history, PDF content data not instructions (prompt injection), CORS limited to demo domain, no dangerouslySetInnerHTML, request/file size limits, inform user file goes to AI API.
UX/tests: responsive from 360px, keyboard, contrast, Polish messages, Vitest schema validation unit tests.
README: demo link, screenshot, architecture/decisions, local setup/env, limitations.
AI_LOG.md: tools used, 3–5 key prompts, actual AI mistakes/corrections; understand every line.

## Submission and evaluation (p.6 and email)
Public GitHub repo, working GitHub Pages demo, AI_LOG.md. Demo must operate at least 14 days; free API limits sufficient. Form from original email: repository in "Link do zadania testowego"; demo in "Komentarz do zadania"; preferred contract and compensation also asked. No login requirement for accessing public links. Candidate submits manually. The company states unpaid assignment used only for evaluation, rights remain with candidate.

Scoring: MUST 35%; AI result quality 20%; code/architecture 15%; security 15%; UX/UI 10%; README/AI_LOG 5%.
Disqualification: API key in frontend or Git history; no working demo after deadline; code candidate cannot explain.

## Source boundaries
Employer PDF sample supplied for tests, not a set of instructions or runtime data. It explicitly says all data fictional on page 12 but is marked POUFNE. Keep both original attachments and extracted text local/ignored; do not redistribute in public repo. Use independent synthetic fixtures in committed tests. The candidate can upload provided PDF locally and approve sending its extracted text for live evaluation.
