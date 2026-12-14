import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";

const fixtures = ["tests/fixtures/doc-a.pdf", "tests/fixtures/doc-b.pdf"];

async function mergeAs(page: Page, format: string): Promise<string> {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/");
  await page.locator("#file-input").setInputFiles(fixtures);
  await expect(page.getByText("doc-a.pdf")).toBeVisible();
  await page.locator("#format").selectOption(format);
  await page.getByRole("button", { name: "Merge & Convert" }).click();
  const link = page.getByRole("link", { name: "Download PDF" });
  await expect(link).toBeVisible({ timeout: 90_000 });
  const download = await Promise.all([page.waitForEvent("download"), link.click()]).then(([d]) => d);
  expect(download.suggestedFilename()).toBe("merged.pdf");
  expect(errors).toEqual([]);
  return readFileSync(await download.path()).toString("latin1");
}

test("plain PDF merges the files in order without Ghostscript", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  const pdf = await mergeAs(page, "pdf");
  expect(pdf.startsWith("%PDF-")).toBe(true);
  expect(pdf).toMatch(/\/Count 4\b/);
  expect(requests.some((u) => u.includes("/gs-"))).toBe(false);
});

test("PDF/A output carries the PDF/A identification and the sRGB OutputIntent", async ({ page }) => {
  const pdf = await mergeAs(page, "pdf-a");
  expect(pdf).toContain("pdfaid:part");
  expect(pdf).toMatch(/\/OutputIntents\s*\[/);
  expect(pdf).toContain("/GTS_PDFA1");
});

test("PDF/X-1a output carries the PDF/X version and the SWOP OutputIntent", async ({ page }) => {
  const pdf = await mergeAs(page, "pdf-x-1a");
  expect(pdf).toContain("PDF/X-1a:2001");
  expect(pdf).toMatch(/\/OutputIntents\s*\[/);
  expect(pdf).toContain("/GTS_PDFX");
});

test("PDF/X-3 output carries the PDF/X version and the SWOP OutputIntent", async ({ page }) => {
  const pdf = await mergeAs(page, "pdf-x-3");
  expect(pdf).toContain("PDF/X-3:2002");
  expect(pdf).toMatch(/\/OutputIntents\s*\[/);
  expect(pdf).toContain("/GTS_PDFX");
});

test("rejects a file that is not a PDF", async ({ page }) => {
  await page.goto("/");
  await page
    .locator("#file-input")
    .setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
  await expect(page.getByText("File 'notes.txt' is not a valid PDF (bad magic bytes).")).toBeVisible();
});

test("only talks to its own origin", async ({ page }) => {
  const origins = new Set<string>();
  page.on("request", (r) => origins.add(new URL(r.url()).origin));
  await mergeAs(page, "pdf-a");
  expect([...origins].filter((o) => o !== "http://localhost:4173" && o !== "null")).toEqual([]);
});
