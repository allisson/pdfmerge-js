import "./style.css";
import type { OutputFormat } from "./commands";
import { move, validatePdf } from "./files";
import type { MergeRequest, MergeResponse } from "./worker";

type Status =
  | { kind: "ready" }
  | { kind: "processing" }
  | { kind: "complete"; url: string }
  | { kind: "error"; message: string; detail: string };

let files: File[] = [];
let status: Status = { kind: "ready" };

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const fileInput = $<HTMLInputElement>("file-input");
const dropZone = $<HTMLButtonElement>("drop-zone");
const addErrors = $<HTMLDivElement>("add-errors");
const fileList = $<HTMLUListElement>("file-list");
const formatSelect = $<HTMLSelectElement>("format");
const titleInput = $<HTMLInputElement>("title");
const mergeButton = $<HTMLButtonElement>("merge");
const statusBox = $<HTMLDivElement>("status");

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function setStatus(next: Status) {
  if (status.kind === "complete") URL.revokeObjectURL(status.url);
  status = next;
  render();
}

async function addFiles(list: FileList | File[]) {
  const errors: string[] = [];
  for (const file of Array.from(list)) {
    const error = await validatePdf(file);
    if (error) errors.push(error);
    else files.push(file);
  }
  addErrors.replaceChildren(...errors.map((e) => el("div", "alert-error", e)));
  if (titleInput.value.trim() === "" && files.length > 0) {
    titleInput.value = files[0].name.replace(/\.pdf$/i, "");
  }
  setStatus({ kind: "ready" });
}

function renderFiles() {
  fileList.replaceChildren(
    ...files.map((file, i) => {
      const li = el(
        "li",
        "flex items-center justify-between px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl transition-all",
      );
      const info = el("span", "flex items-center gap-3 min-w-0");
      info.append(
        el("span", "text-sm font-medium truncate text-slate-200", file.name),
        el("span", "text-xs text-violet-300/80 font-mono shrink-0 tabular-nums", `${(file.size / 1024).toFixed(1)} KB`),
      );
      const actions = el("div", "flex items-center gap-1 shrink-0 ml-3");
      const button = (label: string, title: string, disabled: boolean, onClick: () => void) => {
        const b = el("button", "btn-icon", label);
        b.type = "button";
        b.title = title;
        b.setAttribute("aria-label", `${title}: ${file.name}`);
        b.disabled = disabled;
        b.onclick = onClick;
        return b;
      };
      const busy = status.kind === "processing";
      actions.append(
        button("↑", "Move up", busy || i === 0, () => reorder(i, "up")),
        button("↓", "Move down", busy || i === files.length - 1, () => reorder(i, "down")),
        button("✕", "Remove", busy, () => {
          files = files.filter((_, j) => j !== i);
          setStatus({ kind: "ready" });
        }),
      );
      li.append(info, actions);
      return li;
    }),
  );
}

function reorder(index: number, direction: "up" | "down") {
  files = move(files, index, direction);
  setStatus({ kind: "ready" });
}

function renderStatus() {
  switch (status.kind) {
    case "ready":
      statusBox.replaceChildren(el("p", "text-sm font-medium text-slate-500", "Ready to merge."));
      break;
    case "processing": {
      const box = el("div", "flex items-center gap-3 px-4 py-3 bg-white/5 rounded-xl text-cyan-400 font-medium");
      box.append(
        el("div", "animate-spin rounded-full h-4 w-4 border-b-2 border-cyan-400"),
        el("span", "", "Processing…"),
      );
      statusBox.replaceChildren(box);
      break;
    }
    case "complete": {
      const ok = el(
        "div",
        "flex items-center gap-3 bg-green-500/10 border border-green-500/20 text-green-400 rounded-xl p-4 mb-6",
      );
      ok.append(el("span", "font-medium", "Merge complete!"));
      const link = el("a", "btn-primary px-10 py-4 w-fit", "Download PDF");
      link.href = status.url;
      link.download = `${title()}.pdf`;
      statusBox.replaceChildren(ok, link);
      break;
    }
    case "error": {
      const nodes: HTMLElement[] = [el("div", "alert-error mb-4", `Merge failed: ${status.message}`)];
      if (status.detail) {
        const details = el("details", "mb-5");
        details.append(
          el(
            "summary",
            "cursor-pointer text-sm font-medium text-slate-400 hover:text-slate-200",
            "Show technical details",
          ),
          el("pre", "mt-3 p-4 bg-black/40 rounded-xl text-xs text-slate-300 whitespace-pre-wrap", status.detail),
        );
        nodes.push(details);
      }
      statusBox.replaceChildren(...nodes);
      break;
    }
  }
}

function render() {
  $("post-add-ui").classList.toggle("hidden", files.length === 0);
  mergeButton.disabled = status.kind === "processing";
  formatSelect.disabled = status.kind === "processing";
  titleInput.disabled = status.kind === "processing";
  renderFiles();
  renderStatus();
}

/** Document title and download name; falls back when the field is cleared. */
function title(): string {
  return titleInput.value.trim() || "merged";
}

async function merge() {
  setStatus({ kind: "processing" });
  const request: MergeRequest = {
    format: formatSelect.value as OutputFormat,
    title: title(),
    files: await Promise.all(files.map(async (f) => ({ name: f.name, data: await f.arrayBuffer() }))),
  };
  // A fresh worker per run: its WASM memory is released when it is terminated.
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (event: MessageEvent<MergeResponse>) => {
    worker.terminate();
    const res = event.data;
    if (res.ok) {
      const url = URL.createObjectURL(new Blob([res.pdf as BlobPart], { type: "application/pdf" }));
      setStatus({ kind: "complete", url });
    } else {
      setStatus({ kind: "error", message: res.message, detail: res.detail });
    }
  };
  worker.onerror = (event) => {
    worker.terminate();
    setStatus({
      kind: "error",
      message: "the browser stopped the processing (it may have run out of memory).",
      detail: event.message ?? "",
    });
  };
  worker.postMessage(
    request,
    request.files.map((f) => f.data),
  );
}

dropZone.onclick = () => fileInput.click();
fileInput.onchange = () => {
  if (fileInput.files) addFiles(fileInput.files);
  fileInput.value = "";
};
dropZone.ondragover = (event) => {
  event.preventDefault();
  dropZone.classList.add("border-cyan-400", "bg-cyan-900/30");
};
dropZone.ondragleave = () => dropZone.classList.remove("border-cyan-400", "bg-cyan-900/30");
dropZone.ondrop = (event) => {
  event.preventDefault();
  dropZone.classList.remove("border-cyan-400", "bg-cyan-900/30");
  if (event.dataTransfer) addFiles(event.dataTransfer.files);
};
formatSelect.onchange = () => setStatus({ kind: "ready" });
titleInput.oninput = () => setStatus({ kind: "ready" });
mergeButton.onclick = () => merge();

render();
