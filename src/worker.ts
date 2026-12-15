// Runs the merge (qpdf) and the conversion (Ghostscript) off the main thread.
// Ghostscript (~15 MB) is fetched only the first time a format needs it.

import createQpdf from "@neslinesli93/qpdf-wasm";
import qpdfWasmUrl from "@neslinesli93/qpdf-wasm/dist/qpdf.wasm?url";
import {
  buildConvertArgs,
  buildMergeArgs,
  DEF_PATH,
  definitionFile,
  MERGED_PATH,
  needsConversion,
  OUTPUT_PATH,
  type OutputFormat,
} from "./commands";

export type MergeRequest = { files: { name: string; data: ArrayBuffer }[]; format: OutputFormat; title: string };
export type MergeResponse = { ok: true; pdf: Uint8Array } | { ok: false; message: string; detail: string };

class ToolError extends Error {
  constructor(
    message: string,
    readonly detail: string,
  ) {
    super(message);
  }
}

type EmFS = {
  mkdir(path: string): void;
  writeFile(path: string, data: Uint8Array | string): void;
  readFile(path: string): Uint8Array;
};
type Tool = { callMain(args: string[]): number; FS: EmFS };

// Each run gets a fresh module instance: Emscripten `callMain` is not safe to
// call twice on the same instance, and a fresh instance also frees the memory.
async function runQpdf(inputs: Uint8Array[]): Promise<Uint8Array> {
  const log: string[] = [];
  const qpdf = (await createQpdf({
    locateFile: () => qpdfWasmUrl,
    print: (t: string) => log.push(t),
    printErr: (t: string) => log.push(t),
  } as never)) as unknown as Tool;
  qpdf.FS.mkdir("/work");
  const paths = inputs.map((data, i) => {
    const p = `/work/in-${i}.pdf`;
    qpdf.FS.writeFile(p, data);
    return p;
  });
  const code = qpdf.callMain(buildMergeArgs(paths, MERGED_PATH));
  // qpdf exit code 3 means "succeeded with warnings".
  if (code !== 0 && code !== 3) {
    throw new ToolError(`qpdf failed with exit code ${code}`, log.join("\n"));
  }
  return qpdf.FS.readFile(MERGED_PATH);
}

async function runGhostscript(format: OutputFormat, title: string, merged: Uint8Array): Promise<Uint8Array> {
  const log: string[] = [];
  const { default: createGs } = await import("@gs-wasm/gs.js");
  const { default: gsWasmUrl } = await import("@gs-wasm/gs.wasm?url");
  const gs = (await createGs({
    locateFile: () => gsWasmUrl,
    print: (t: string) => log.push(t),
    printErr: (t: string) => log.push(t),
  })) as Tool;
  gs.FS.mkdir("/work");
  gs.FS.writeFile(MERGED_PATH, merged);
  const def = definitionFile(format, title);
  if (def !== undefined) {
    gs.FS.writeFile(DEF_PATH, def);
  }
  const code = gs.callMain(buildConvertArgs(format, MERGED_PATH, OUTPUT_PATH));
  if (code !== 0) {
    throw new ToolError(`Ghostscript failed with exit code ${code}`, log.join("\n"));
  }
  return gs.FS.readFile(OUTPUT_PATH);
}

export async function mergeAndConvert(req: MergeRequest): Promise<Uint8Array> {
  const merged = await runQpdf(req.files.map((f) => new Uint8Array(f.data)));
  return needsConversion(req.format) ? runGhostscript(req.format, req.title, merged) : merged;
}

self.onmessage = async (event: MessageEvent<MergeRequest>) => {
  let response: MergeResponse;
  try {
    const pdf = await mergeAndConvert(event.data);
    response = { ok: true, pdf };
  } catch (err) {
    response = {
      ok: false,
      message: err instanceof Error ? err.message : String(err),
      detail: err instanceof ToolError ? err.detail : "",
    };
  }
  if (response.ok) {
    self.postMessage(response, { transfer: [response.pdf.buffer as ArrayBuffer] });
  } else {
    self.postMessage(response);
  }
};
