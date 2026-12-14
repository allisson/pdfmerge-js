# 0001 — Convert with Ghostscript compiled to WebAssembly, and license the project AGPL-3.0

- Status: accepted
- Date: 2026-12-14

## Context

The browser edition must offer the same four output formats as the server edition (PDF, PDF/A, PDF/X-1a, PDF/X-3) with no server. The server edition converts with Ghostscript `pdfwrite`. No permissively licensed JavaScript library produces PDF/A or PDF/X; the WebAssembly builds of Ghostscript that exist (`@bentopdf/gs-wasm`, `ghostscript-wasm-esm`) are AGPL-3.0, like Ghostscript itself.

Alternatives considered:

1. Offer only plain PDF (qpdf or pdf-lib, permissive licenses, small download). Drops what sets the product apart.
2. Keep the project MIT and load `gs.wasm` from a CDN. Still ships AGPL code to the user as part of the app, so the license position stays unclear, and the page then depends on a third-party origin.
3. Ghostscript WASM shipped with the app, project licensed AGPL-3.0-only. Chosen.

## Decision

- Convert with `@bentopdf/gs-wasm` (Ghostscript 10.06.0, `AGPL-3.0-only`), using the same arguments as the server edition.
- Serve `gs.wasm` (15.5 MB) from the app's own origin, and load it only when the chosen output format needs it. Plain PDF never downloads it.
- License the whole project `AGPL-3.0-only`. The source is public, so the license adds no cost.

## Consequences

- First conversion costs a ~11 MB (gzip) download; plain PDF does not.
- Measured on 2026-12-14: the PDF/A, PDF/X-1a and PDF/X-3 markers match native Ghostscript 10.08.1 output for the same input; 4 × 100 MB inputs merge and convert to PDF/A in Chromium in ~20 s.
- Moving back to a permissive license means dropping Ghostscript, and with it PDF/A and PDF/X.
