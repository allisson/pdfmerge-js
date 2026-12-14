import { describe, expect, it } from "vitest";
import { MAX_FILE_MB, move, validatePdf } from "./files";

const named = (parts: BlobPart[], name: string) => Object.assign(new Blob(parts), { name });

describe("validatePdf", () => {
  it("accepts a file starting with %PDF-", async () => {
    expect(await validatePdf(named(["%PDF-1.7\n"], "a.pdf"))).toBeUndefined();
  });

  it("rejects an empty file", async () => {
    expect(await validatePdf(named([], "a.pdf"))).toBe("File 'a.pdf' is empty.");
  });

  it("rejects a file without the PDF magic bytes", async () => {
    expect(await validatePdf(named(["hello"], "a.txt"))).toBe("File 'a.txt' is not a valid PDF (bad magic bytes).");
  });

  it("rejects a file over the size limit", async () => {
    const big = { name: "big.pdf", size: MAX_FILE_MB * 1024 * 1024 + 1 } as Blob & { name: string };
    expect(await validatePdf(big)).toBe(`File 'big.pdf' exceeds maximum allowed size of ${MAX_FILE_MB} MB.`);
  });
});

describe("move", () => {
  it("swaps with the neighbour", () => {
    expect(move(["a", "b", "c"], 1, "up")).toEqual(["b", "a", "c"]);
    expect(move(["a", "b", "c"], 1, "down")).toEqual(["a", "c", "b"]);
  });

  it("leaves the ends in place", () => {
    expect(move(["a", "b"], 0, "up")).toEqual(["a", "b"]);
    expect(move(["a", "b"], 1, "down")).toEqual(["a", "b"]);
  });
});
