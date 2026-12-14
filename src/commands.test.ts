import { describe, expect, it } from "vitest";
import { buildConvertArgs, buildMergeArgs, DEF_PATH, needsConversion, pdfxDefinition } from "./commands";

describe("buildMergeArgs", () => {
  it("keeps the given order and takes every page", () => {
    expect(buildMergeArgs(["/a.pdf", "/b.pdf"], "/out.pdf")).toEqual([
      "--empty",
      "--pages",
      "/a.pdf",
      "1-z",
      "/b.pdf",
      "1-z",
      "--",
      "/out.pdf",
    ]);
  });

  it("rejects an empty list", () => {
    expect(() => buildMergeArgs([], "/out.pdf")).toThrow("No files provided for merging.");
  });
});

describe("buildConvertArgs", () => {
  it("adds the PDF/X definition file before the input", () => {
    const args = buildConvertArgs("pdf-x-1a", "/in.pdf", "/out.pdf");
    expect(args).toContain("-sProcessColorModel=DeviceCMYK");
    expect(args.slice(-2)).toEqual([DEF_PATH, "/in.pdf"]);
    expect(pdfxDefinition("pdf-x-1a")).toContain("PDF/X-1a:2001");
  });

  it("converts PDF/A without a definition file", () => {
    const args = buildConvertArgs("pdf-a", "/in.pdf", "/out.pdf");
    expect(args).toContain("-dPDFA=1");
    expect(args).not.toContain(DEF_PATH);
    expect(args.at(-1)).toBe("/in.pdf");
  });

  it("skips Ghostscript for plain PDF only", () => {
    expect(needsConversion("pdf")).toBe(false);
    expect(needsConversion("pdf-a")).toBe(true);
  });
});
