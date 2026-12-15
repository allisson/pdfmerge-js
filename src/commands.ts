// Command lines for qpdf (merge) and Ghostscript (conversion), ported from the
// server edition (pdfmerge: app/services/merge.py and app/services/convert.py).

export const OUTPUT_FORMATS = ["pdf", "pdf-a", "pdf-x-1a", "pdf-x-3"] as const;
export type OutputFormat = (typeof OUTPUT_FORMATS)[number];

export const MERGED_PATH = "/work/merged.pdf";
export const OUTPUT_PATH = "/work/output.pdf";
export const DEF_PATH = "/work/def.ps";

export function buildMergeArgs(inputPaths: string[], outputPath: string): string[] {
  if (inputPaths.length === 0) {
    throw new Error("No files provided for merging.");
  }
  return ["--empty", "--pages", ...inputPaths.flatMap((p) => [p, "1-z"]), "--", outputPath];
}

// PDF/X requires an OutputIntent: the SWOP CMYK profile from the Ghostscript ROM.
const PDFX_OUTPUT_INTENT = `/ICCProfile (%rom%iccprofiles/default_cmyk.icc) def
[/_objdef {icc_PDFX} /type /stream /OBJ pdfmark
[{icc_PDFX} << /N 4 >> /PUT pdfmark
[{icc_PDFX} ICCProfile (r) file /PUT pdfmark
[/_objdef {OutputIntent_PDFX} /type /dict /OBJ pdfmark
[{OutputIntent_PDFX} <<
  /Type /OutputIntent
  /S /GTS_PDFX
  /OutputCondition (Commercial and specialty printing)
  /OutputConditionIdentifier (CGATS TR 001)
  /RegistryName (http://www.color.org)
  /DestOutputProfile {icc_PDFX}
>> /PUT pdfmark
[{Catalog} <</OutputIntents [ {OutputIntent_PDFX} ]>> /PUT pdfmark
`;

// PostScript pdfmark bodies run before the input. PDF/A embeds the sRGB profile
// from the Ghostscript ROM as the OutputIntent, which PDF/A requires.
const DEFINITIONS: Partial<Record<OutputFormat, string>> = {
  "pdf-a": `/ICCProfile (%rom%iccprofiles/srgb.icc) def
[/_objdef {icc_PDFA} /type /stream /OBJ pdfmark
[{icc_PDFA} << /N 3 >> /PUT pdfmark
[{icc_PDFA} ICCProfile (r) file /PUT pdfmark
[/_objdef {OutputIntent_PDFA} /type /dict /OBJ pdfmark
[{OutputIntent_PDFA} <<
  /Type /OutputIntent
  /S /GTS_PDFA1
  /DestOutputProfile {icc_PDFA}
  /OutputConditionIdentifier (sRGB)
>> /PUT pdfmark
[{Catalog} <</OutputIntents [ {OutputIntent_PDFA} ]>> /PUT pdfmark
`,
  "pdf-x-1a": `[ /GTS_PDFXVersion (PDF/X-1:2001)
  /GTS_PDFXConformance (PDF/X-1a:2001)
  /Trapped /False
  /DOCINFO pdfmark
${PDFX_OUTPUT_INTENT}`,
  "pdf-x-3": `[ /GTS_PDFXVersion (PDF/X-3:2002)
  /Trapped /False
  /DOCINFO pdfmark
${PDFX_OUTPUT_INTENT}`,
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

/** PDF text string in UTF-16BE hex, so any title needs no escaping. */
export function pdfTextString(text: string): string {
  let hex = "FEFF";
  for (let i = 0; i < text.length; i++) {
    hex += text.charCodeAt(i).toString(16).toUpperCase().padStart(4, "0");
  }
  return `<${hex}>`;
}

/**
 * PostScript pdfmark file the format needs before the input, if any. It also
 * sets the document title: the PDF/X preflight rejects a file without one.
 */
export function definitionFile(format: OutputFormat, title: string): string | undefined {
  const body = DEFINITIONS[format];
  if (body === undefined) return undefined;
  return `%!\n[ /Title ${pdfTextString(title)} /DOCINFO pdfmark\n${body}`;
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
  if (DEFINITIONS[format] !== undefined) {
    args.push(DEF_PATH);
  }
  args.push(inputPath);
  return args;
}
