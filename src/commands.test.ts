import { describe, expect, it } from "vitest";
import { buildConvertArgs, buildMergeArgs, DEF_PATH, definitionFile, needsConversion, pdfTextString } from "./commands";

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
    expect(definitionFile("pdf-x-1a", "t")).toContain("PDF/X-1a:2001");
  });

  it("adds the PDF/A definition file, with the sRGB OutputIntent, before the input", () => {
    const args = buildConvertArgs("pdf-a", "/in.pdf", "/out.pdf");
    expect(args).toContain("-dPDFA=1");
    expect(args.slice(-2)).toEqual([DEF_PATH, "/in.pdf"]);
    const def = definitionFile("pdf-a", "t");
    expect(def).toContain("(%rom%iccprofiles/srgb.icc)");
    expect(def).toContain("/S /GTS_PDFA1");
    expect(def).toContain("/OutputIntents");
  });

  it.each(["pdf-x-1a", "pdf-x-3"] as const)("embeds the SWOP OutputIntent for %s", (format) => {
    const def = definitionFile(format, "t");
    expect(def).toContain("(%rom%iccprofiles/default_cmyk.icc)");
    expect(def).toContain("/S /GTS_PDFX");
    expect(def).toContain("/OutputConditionIdentifier (CGATS TR 001)");
    expect(def).toContain("/OutputIntents");
  });

  it.each(["pdf-a", "pdf-x-1a", "pdf-x-3"] as const)("writes the document title for %s", (format) => {
    expect(definitionFile(format, "Vol (1)")).toContain(`[ /Title ${pdfTextString("Vol (1)")} /DOCINFO pdfmark`);
  });

  it("uses no definition file for plain PDF", () => {
    expect(definitionFile("pdf", "t")).toBeUndefined();
    expect(buildConvertArgs("pdf", "/in.pdf", "/out.pdf")).not.toContain(DEF_PATH);
  });

  it("skips Ghostscript for plain PDF only", () => {
    expect(needsConversion("pdf")).toBe(false);
    expect(needsConversion("pdf-a")).toBe(true);
  });
});

describe("pdfTextString", () => {
  it("encodes the text as a UTF-16BE hex string with a byte order mark", () => {
    expect(pdfTextString("Ção (1)")).toBe("<FEFF00C700E3006F0020002800310029>");
  });
});
