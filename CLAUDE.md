# PDF Merge (browser edition)

Static site (Vite + TypeScript, no framework) that merges PDFs with qpdf WASM and converts them with Ghostscript WASM, in a Web Worker. No server, no storage. Deployed on Cloudflare Pages.

- Domain terms: `GLOSSARY.md`. Decisions: `docs/adr/`.
- `src/commands.ts` holds the qpdf/Ghostscript arguments, ported from the server edition (`allisson/pdfmerge`, `app/services/merge.py` and `convert.py`). Keep them in step.
- Every request must stay on the app's own origin; the CSP in `public/_headers` enforces it, and `vite preview` (used by e2e) serves the same headers.
- Before finishing a change: `pnpm lint && pnpm test && pnpm test:e2e`.
