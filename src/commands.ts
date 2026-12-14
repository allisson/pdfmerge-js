// Command lines for qpdf (merge) and Ghostscript (conversion), ported from the
// server edition (pdfmerge: app/services/merge.py and app/services/convert.py).

export const OUTPUT_FORMATS = ["pdf", "pdf-a", "pdf-x-1a", "pdf-x-3"] as const;
export type OutputFormat = (typeof OUTPUT_FORMATS)[number];

export const MERGED_PATH = "/work/merged.pdf";
export const OUTPUT_PATH = "/work/output.pdf";
export const DEF_PATH = "/work/PDFX_def.ps";

export function buildMergeArgs(inputPaths: string[], outputPath: string): string[] {
  if (inputPaths.length === 0) {
    throw new Error("No files provided for merging.");
  }
  return ["--empty", "--pages", ...inputPaths.flatMap((p) => [p, "1-z"]), "--", outputPath];
}

const PDFX_DEF: Partial<Record<OutputFormat, string>> = {
  "pdf-x-1a": `%!
[ /GTS_PDFXVersion (PDF/X-1:2001)
  /GTS_PDFXConformance (PDF/X-1a:2001)
  /Trapped /False
  /DOCINFO pdfmark
`,
  "pdf-x-3": `%!
[ /GTS_PDFXVersion (PDF/X-3:2002)
  /Trapped /False
  /DOCINFO pdfmark
`,
};

const FORMAT_FLAGS: Record<OutputFormat, string[]> = {
  pdf: ["-dCompatibilityLevel=1.7"],
  "pdf-a": [
    "-dPDFA=1",
    "-dPDFACompatibilityPolicy=1",
    "-sProcessColorModel=DeviceRGB",
    "-sColorConversionStrategy=RGB",
  ],
  "pdf-x-1a": ["-dPDFX", "-sProcessColorModel=DeviceCMYK", "-sColorConversionStrategy=CMYK"],
  "pdf-x-3": ["-dPDFX", "-sColorConversionStrategy=UseDeviceIndependentColor"],
};

/** PostScript pdfmark file the format needs before the input, if any. */
export function pdfxDefinition(format: OutputFormat): string | undefined {
  return PDFX_DEF[format];
}

/** Whether the format needs Ghostscript; plain PDF is the qpdf merge as is. */
export function needsConversion(format: OutputFormat): boolean {
  return format !== "pdf";
}

export function buildConvertArgs(format: OutputFormat, inputPath: string, outputPath: string): string[] {
  const args = [
    "-dBATCH",
    "-dNOPAUSE",
    "-dQUIET",
    "-sDEVICE=pdfwrite",
    `-sOutputFile=${outputPath}`,
    ...FORMAT_FLAGS[format],
  ];
  if (pdfxDefinition(format) !== undefined) {
    args.push(DEF_PATH);
  }
  args.push(inputPath);
  return args;
}
