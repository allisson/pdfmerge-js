// Validation rules ported from the server edition (pdfmerge: app/services/upload.py).

export const MAX_FILE_MB = 100;
const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

/** Returns an error message for an unacceptable file, or undefined if it is fine. */
export async function validatePdf(file: Blob & { name: string }): Promise<string | undefined> {
  if (file.size === 0) {
    return `File '${file.name}' is empty.`;
  }
  if (file.size > MAX_FILE_MB * 1024 * 1024) {
    return `File '${file.name}' exceeds maximum allowed size of ${MAX_FILE_MB} MB.`;
  }
  const head = new Uint8Array(await file.slice(0, PDF_MAGIC.length).arrayBuffer());
  if (!PDF_MAGIC.every((byte, i) => head[i] === byte)) {
    return `File '${file.name}' is not a valid PDF (bad magic bytes).`;
  }
  return undefined;
}

/** Returns a copy of `items` with the item at `index` swapped with its neighbour. */
export function move<T>(items: readonly T[], index: number, direction: "up" | "down"): T[] {
  const target = direction === "up" ? index - 1 : index + 1;
  const copy = [...items];
  if (target < 0 || target >= copy.length) {
    return copy;
  }
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
}
