---
name: pdf-extraction
description: Implement and verify PDF.js file validation, page-aware extraction, worker bundling, browser privacy, and scanned-page detection. Use for upload, parsing, and file handling.
---
# PDF extraction
Read docs/brief.md F-01/F-02, product.md, security.md.
- Use maintained pdfjs-dist compatible with Vite and chosen browser. Check installed docs/types for worker import and configuration; bundle matching worker asset under /repo/ base; verify real production build, not only dev. Avoid CDN dependency or executing document content.
- Validate file selection and drag/drop via same path. PDF only, 10 MB limit before reading, check PDF signature/parser, do not rely solely on extension/MIME; handle bad/missing MIME when valid PDF. Bound pages, extracted text, time; reject oversized or unsupported input clearly, never silently truncate.
- Extract real per-page text via getTextContent, preserve page numbers, line boundaries and table order where feasible; avoid naïve concatenation without spaces. Use page partition (all pages represented as text or unread/empty). If page has no usable text, report that page; all-scan unsupported if OCR deferred. Image-only page does not mean complete analysis. Keep actual page count. Destroy loading task/document resources and guard stale runs; cancel or ignore older async completion on new selection.
- Extract locally; send only bounded page text and safe file metadata after explicit analysis/notice. No persistence, PDF preview scripts/links/attachments, or raw document in logs. Display file name as escaped text.
- Test real synthetic multi-page PDF, blank page, corrupt/mislabeled/oversized/password-protected, base-path worker, actual sample p.11 unread. Do not hardcode sample answer or filename. If OCR considered, get approval after MUST; verify actual OCR separately and retain page provenance.
- UI Polish, keyboard drop zone, loading/error/retry, 360px. No stale result or duplicate paid calls. Document exact extraction and coverage limitations.
