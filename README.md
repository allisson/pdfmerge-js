# PDF Merge (browser edition)

Merge PDF files in a chosen order and download the result as PDF, PDF/A, PDF/X-1a or PDF/X-3. Everything runs in the browser: files never leave the device.

Live: https://pdfmerge.allisson.dev

Browser edition of [pdfmerge](https://github.com/allisson/pdfmerge), which runs the same pipeline on a server.

## How it works

1. **Merge** — [qpdf](https://github.com/qpdf/qpdf) compiled to WebAssembly (`qpdf --empty --pages <file> 1-z ...`).
2. **Convert** — [Ghostscript](https://www.ghostscript.com/) compiled to WebAssembly (`pdfwrite`), only for PDF/A and PDF/X. Its 15.5 MB `gs.wasm` is downloaded the first time one of those formats is used.

Both run in a Web Worker, so the page stays responsive. A strict Content-Security-Policy (`public/_headers`) keeps every request on the app's own origin.

Limits: 100 MB per file; no limit on the total beyond the browser's memory.

## Development

Requires Node 22+ and pnpm.

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm lint         # Biome
pnpm test         # Vitest (unit)
pnpm test:e2e     # Playwright: merges and converts real PDFs in Chromium under the production CSP
pnpm build        # outputs dist/
```

First time running e2e: `pnpm exec playwright install chromium`.

## Deploy

Cloudflare Pages, Git integration: every push to `main` deploys to production, every PR gets a preview.

| Setting                | Value                   |
| ---------------------- | ----------------------- |
| Build command          | `pnpm build`            |
| Build output directory | `dist`                  |
| Custom domain          | `pdfmerge.allisson.dev` |

## License

[AGPL-3.0-only](LICENSE), because the app ships Ghostscript, which is AGPL. See [ADR 0001](docs/adr/0001-ghostscript-wasm-and-agpl.md).
