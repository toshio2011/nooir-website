import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { zipSync, unzipSync } from "fflate";
import { folioReviewInventoryCacheKey } from "../src/resources/reviewInventory";
import { readPanelFixtures } from "../tests/parity/panelFixture";
import { runHubPanelDetection } from "../src/tools/hubPanel";
import { inspectXtcBook } from "../src/tools/xtc";
import { readImagePackageFromEpub, readImagePageEntriesFromEpub, readImagePagesFromEpub } from "../src/tools/epubImages";
import { BACKUP_CHUNK_BYTES, createBackupContainer } from "../src/installer/backupContainer";
import { referenceLayouts } from "../src/installer/partition";
import { makeChapteredCbzArchive, makeMultiSpineIrregularEpub, makeSolidBmp, multiSpineOutputGray, multiSpineSourcePages } from "../tests/fixtures/multi-spine-irregular-epub";

type HubGolden = {
  hubCommit: string;
  width: number;
  height: number;
  luminanceHex: string;
  cases: Array<{ name: string; depth: number; algorithm: string; legacyDither: boolean; levelsHex: string; pageHex: string; bookHex: string | null }>;
};
type HubPanelGolden = { hubCommit: string; panelGrid: { rtl: { regions: number[][] } } };
const hubGolden = JSON.parse(readFileSync(new URL("../tests/fixtures/hub-grayscale-golden.json", import.meta.url), "utf8")) as HubGolden;
const panelGolden = JSON.parse(readFileSync(new URL("../tests/fixtures/hub-panel-golden-v1.json", import.meta.url), "utf8")) as HubPanelGolden;
const hubPanelFixture = readPanelFixtures();

async function openTools(page: Page): Promise<void> {
  await page.goto("/#tools");
  await page.locator("#tools").scrollIntoViewIfNeeded();
  await expect(page.getByRole("tab", { name: "Universal Book Converter" })).toBeVisible();
}

async function openInstaller(page: Page): Promise<void> {
  await page.goto("/#install");
  await page.locator("#install").scrollIntoViewIfNeeded();
  await expect(page.locator("#installer-device")).toBeVisible();
}

function makeBlankPdf(pageCount: number, info?: { title?: string; author?: string }): Buffer {
  const objects: string[] = [];
  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  objects.push(`<< /Type /Pages /Count ${pageCount} /Kids [${Array.from({ length: pageCount }, (_, i) => `${3 + i * 2} 0 R`).join(" ")}] >>`);
  for (let i = 0; i < pageCount; i++) {
    const pageId = 3 + i * 2, streamId = pageId + 1;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 320 520] /Resources << >> /Contents ${streamId} 0 R >>`);
    objects.push("<< /Length 4 >>\nstream\nq Q\nendstream");
  }
  if (info) {
    const escaped = (value: string | undefined) => (value ?? "").replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)");
    objects.push(`<< /Title (${escaped(info.title)}) /Author (${escaped(info.author)}) >>`);
  }
  let source = "%PDF-1.4\n";
  const offsets = [0];
  for (let index = 0; index < objects.length; index++) {
    offsets.push(Buffer.byteLength(source, "ascii"));
    source += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xref = Buffer.byteLength(source, "ascii");
  source += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  source += offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  const infoEntry = info ? ` /Info ${objects.length} 0 R` : "";
  source += `trailer\n<< /Size ${offsets.length} /Root 1 0 R${infoEntry} >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(source, "ascii");
}

function makeTextOnlyPdf(): Buffer {
  const streams = [
    "BT /F1 18 Tf 30 440 Td (First reflow paragraph. This synthetic paragraph clears the Hub threshold.) Tj ET",
    "BT /F1 18 Tf 30 440 Td (Second reflow paragraph. This synthetic paragraph clears the Hub threshold.) Tj ET",
  ];
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 2 /Kids [3 0 R 5 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 800 480] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${Buffer.byteLength(streams[0]!, "ascii")} >>\nstream\n${streams[0]}\nendstream`,
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 800 480] /Resources << /Font << /F1 7 0 R >> >> /Contents 6 0 R >>",
    `<< /Length ${Buffer.byteLength(streams[1]!, "ascii")} >>\nstream\n${streams[1]}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Title (Synthetic text PDF) /Author (Nooir test fixture) >>",
  ];
  let source = "%PDF-1.4\n";
  const offsets = [0];
  for (let index = 0; index < objects.length; index++) {
    offsets.push(Buffer.byteLength(source, "ascii"));
    source += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xref = Buffer.byteLength(source, "ascii");
  source += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  source += offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  source += `trailer\n<< /Size ${offsets.length} /Root 1 0 R /Info 8 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(source, "ascii");
}

function withExifOrientation(jpeg: Buffer, orientation: 3 | 6 | 8): Buffer {
  // Minimal little-endian EXIF APP1 orientation tag. Pixel payload stays byte-identical.
  const payload = Buffer.from([
    0x45, 0x78, 0x69, 0x66, 0, 0, 0x49, 0x49, 0x2a, 0, 8, 0, 0, 0,
    1, 0, 0x12, 0x01, 3, 0, 1, 0, 0, 0, orientation, 0, 0, 0, 0, 0, 0, 0,
  ]);
  return Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xe1, 0, payload.length + 2]), payload, jpeg.subarray(2)]);
}

function makeMixedPdf(): Buffer {
  const firstText = "BT /F1 18 Tf 30 440 Td (First selectable text page with enough body content to reflow safely.) Tj ET";
  const secondText = "BT /F1 18 Tf 30 440 Td (Second selectable text page keeps its place between illustrations.) Tj ET";
  const firstPlacement = "q 200 0 0 200 100 100 cm /Im0 Do Q";
  const secondPlacement = "q 180 0 0 220 300 80 cm /Im1 Do Q";
  const imageData = Buffer.from([255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255]).toString("hex").toUpperCase() + ">";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 4 /Kids [3 0 R 5 0 R 7 0 R 9 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 800 480] /Resources << /Font << /F1 11 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${Buffer.byteLength(firstText, "ascii")} >>\nstream\n${firstText}\nendstream`,
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 800 480] /Resources << /XObject << /Im0 12 0 R >> >> /Contents 6 0 R >>",
    `<< /Length ${Buffer.byteLength(firstPlacement, "ascii")} >>\nstream\n${firstPlacement}\nendstream`,
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 800 480] /Resources << /Font << /F1 11 0 R >> >> /Contents 8 0 R >>",
    `<< /Length ${Buffer.byteLength(secondText, "ascii")} >>\nstream\n${secondText}\nendstream`,
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 800 480] /Resources << /XObject << /Im1 13 0 R >> >> /Contents 10 0 R >>",
    `<< /Length ${Buffer.byteLength(secondPlacement, "ascii")} >>\nstream\n${secondPlacement}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Type /XObject /Subtype /Image /Width 2 /Height 2 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /ASCIIHexDecode /Length ${Buffer.byteLength(imageData, "ascii")} >>\nstream\n${imageData}\nendstream`,
    `<< /Type /XObject /Subtype /Image /Width 2 /Height 2 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /ASCIIHexDecode /Length ${Buffer.byteLength(imageData, "ascii")} >>\nstream\n${imageData}\nendstream`,
  ];
  let source = "%PDF-1.4\n";
  const offsets = [0];
  for (let index = 0; index < objects.length; index++) {
    offsets.push(Buffer.byteLength(source, "ascii"));
    source += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xref = Buffer.byteLength(source, "ascii");
  source += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  source += offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  source += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(source, "ascii");
}

function makeTextImageTextPdf(options: { clipImage?: boolean; secondImage?: boolean; imageCopies?: number; coverPlacement?: "boundary" | "over" } = {}): Buffer {
  const firstText = "BT /F1 14 Tf 20 320 Td (First text block before a placed illustration with enough words to reflow.) Tj ET";
  const imagePlacement = options.clipImage
    ? "q 20 120 50 80 re W n 100 0 0 80 20 120 cm /Im0 Do Q"
    : options.coverPlacement === "over"
      ? "q 226 0 0 301 20 20 cm /Im0 Do Q"
      : options.coverPlacement === "boundary"
        ? "q 225 0 0 300 20 20 cm /Im0 Do Q"
        : "q 100 0 0 80 20 120 cm /Im0 Do Q";
  const secondImagePlacement = options.secondImage ? "q 60 0 0 60 180 100 cm /Im1 Do Q" : "";
  const repeatedImagePlacements = Array.from({ length: Math.max(0, (options.imageCopies ?? 1) - 1) }, (_, index) => {
    const x = 20 + (index % 2) * 140, y = 120 + (index % 3) * 90;
    return `q 100 0 0 60 ${x} ${y} cm /Im0 Do Q`;
  }).join("\n");
  const secondText = "BT /F1 14 Tf 20 80 Td (Second text block after the placed illustration remains selectable and ordered.) Tj ET";
  const rgb = Buffer.alloc(100 * 80 * 3);
  for (let offset = 0; offset < rgb.length; offset += 3) { rgb[offset] = 240; rgb[offset + 1] = 30; rgb[offset + 2] = 20; }
  for (let y = 35; y < 45; y++) for (let x = 0; x < 100; x++) {
    const offset = (y * 100 + x) * 3;
    rgb[offset] = 20; rgb[offset + 1] = 220; rgb[offset + 2] = 40;
  }
  const imageHex = rgb.toString("hex").toUpperCase() + ">";
  const content = `${firstText}\n${imagePlacement}\n${repeatedImagePlacements}\n${secondImagePlacement}\n${secondText}`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Resources << /Font << /F1 5 0 R >> /XObject << /Im0 6 0 R ${options.secondImage ? "/Im1 7 0 R" : ""} >> >> /Contents 4 0 R >>`,
    `<< /Length ${Buffer.byteLength(content, "ascii")} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Type /XObject /Subtype /Image /Width 100 /Height 80 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /ASCIIHexDecode /Length ${Buffer.byteLength(imageHex, "ascii")} >>\nstream\n${imageHex}\nendstream`,
  ];
  if (options.secondImage) {
    const blue = Buffer.alloc(60 * 60 * 3);
    for (let offset = 0; offset < blue.length; offset += 3) { blue[offset] = 25; blue[offset + 1] = 70; blue[offset + 2] = 235; }
    const secondHex = blue.toString("hex").toUpperCase() + ">";
    objects.push(`<< /Type /XObject /Subtype /Image /Width 60 /Height 60 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /ASCIIHexDecode /Length ${Buffer.byteLength(secondHex, "ascii")} >>\nstream\n${secondHex}\nendstream`);
  }
  let source = "%PDF-1.4\n";
  const offsets = [0];
  for (let index = 0; index < objects.length; index++) {
    offsets.push(Buffer.byteLength(source, "ascii"));
    source += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xref = Buffer.byteLength(source, "ascii");
  source += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  source += offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  source += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(source, "ascii");
}

function makeVectorThresholdPdf(rectangles: number, mixedPathOperators = false): Buffer {
  const text = "BT /F1 14 Tf 20 300 Td (Readable text remains selectable before the vector marks.) Tj ET";
  const mixedBelowThreshold = ["20 80 m", "30 80 l", "40 100 60 100 80 80 c", "90 80 100 90 110 80 v",
    "120 80 130 90 140 80 y", "145 90 l", "150 100 170 100 180 80 c", "190 80 l", "200 80 l", "210 90 l", "S"];
  const mixedAtThreshold = [...mixedBelowThreshold.slice(0, 9), "S", "220 80 m f"];
  const paths = mixedPathOperators ? (rectangles === 11 ? mixedBelowThreshold : mixedAtThreshold).join("\n")
    : Array.from({ length: rectangles }, (_, index) => `${20 + index * 24} 80 12 12 re S`).join("\n");
  const content = `${text}\n${paths}`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${Buffer.byteLength(content, "ascii")} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let source = "%PDF-1.4\n";
  const offsets = [0];
  for (let index = 0; index < objects.length; index++) {
    offsets.push(Buffer.byteLength(source, "ascii"));
    source += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xref = Buffer.byteLength(source, "ascii");
  source += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  source += offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  source += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(source, "ascii");
}

function makeRotatedReflowPdf(): Buffer {
  const first = "First visual rotated line contains enough text to qualify for safe reflow.";
  const second = "Second visual rotated line contains enough text to qualify for safe reflow.";
  // Write the visually lower line first in the content stream. A correct
  // viewport-space ordering sorts the two by their displayed baselines.
  const content = `BT /F1 14 Tf 1 0 0 1 100 150 Tm (${second}) Tj ET\nBT /F1 14 Tf 1 0 0 1 30 150 Tm (${first}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /CropBox [20 30 280 180] /Rotate 90 /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${Buffer.byteLength(content, "ascii")} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let source = "%PDF-1.4\n";
  const offsets = [0];
  for (let index = 0; index < objects.length; index++) {
    offsets.push(Buffer.byteLength(source, "ascii"));
    source += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xref = Buffer.byteLength(source, "ascii");
  source += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  source += offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  source += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(source, "ascii");
}

function makeUnrenderableAnnotationPdf(): Buffer {
  const content = "BT /F1 14 Tf 20 150 Td (Selectable synthetic text beside an annotation.) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << /Font << /F1 6 0 R >> >> /Contents 4 0 R /Annots [5 0 R] >>",
    `<< /Length ${Buffer.byteLength(content, "ascii")} >>\nstream\n${content}\nendstream`,
    "<< /Type /Annot /Subtype /Square /Rect [40 80 120 140] /C [1 0 0] /Contents (Synthetic markup without a raster appearance) >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let source = "%PDF-1.4\n";
  const offsets = [0];
  for (let index = 0; index < objects.length; index++) {
    offsets.push(Buffer.byteLength(source, "ascii"));
    source += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xref = Buffer.byteLength(source, "ascii");
  source += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  source += offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  source += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(source, "ascii");
}

function makeRenderableAnnotationPdf(): Buffer {
  const content = "BT /F1 14 Tf 20 150 Td (Selectable text beside a rendered annotation.) Tj ET";
  const appearance = "q 1 0 0 RG 4 w 2 2 76 56 re S Q";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << /Font << /F1 6 0 R >> >> /Contents 4 0 R /Annots [5 0 R] >>",
    `<< /Length ${Buffer.byteLength(content, "ascii")} >>\nstream\n${content}\nendstream`,
    "<< /Type /Annot /Subtype /Square /Rect [40 80 120 140] /AP << /N 7 0 R >> >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Type /XObject /Subtype /Form /BBox [0 0 80 60] /Resources << >> /Length ${Buffer.byteLength(appearance, "ascii")} >>\nstream\n${appearance}\nendstream`,
  ];
  let source = "%PDF-1.4\n";
  const offsets = [0];
  for (let index = 0; index < objects.length; index++) {
    offsets.push(Buffer.byteLength(source, "ascii"));
    source += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xref = Buffer.byteLength(source, "ascii");
  source += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  source += offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  source += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(source, "ascii");
}

test("homepage exposes all sections and a usable theme control", async ({ page }) => {
  await page.route("**/resources/catalogs/review/inventory.json", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      schema: "nooir-review-inventory-v1", status: "unsigned-review-only",
      productionPublicationEnabled: false, directInstallationEnabled: false,
      entries: [
        { kind: "translation", path: "languages/fr.yaml", bytes: 100, sha256: "a".repeat(64), status: "review-only", candidateProfiles: ["x3", "x4"], format: "Nooir flat YAML review" },
        { kind: "native-font", path: "fonts/native/test.ttf", bytes: 200, sha256: "b".repeat(64), status: "review-only", candidateProfiles: ["x4-pro"], format: "TTF", family: "Test" },
        { kind: "hyphenation", path: "hyphenation/unqualified.cphyph", bytes: 300, sha256: "c".repeat(64), status: "review-only", candidateProfiles: [], format: "CPHY v1" },
        { kind: "bitmap-font", path: "fonts/bitmap/Bitter/Bitter_8.cpfont", bytes: 400, sha256: "d".repeat(64), status: "review-only", candidateProfiles: [], format: "CPFONT v4", family: "Bitter", pointSize: 8, styles: ["regular"] },
        { kind: "bitmap-font", path: "fonts/bitmap/Bitter/Bitter_22.cpfont", bytes: 500, sha256: "e".repeat(64), status: "review-only", candidateProfiles: [], format: "CPFONT v4", family: "Bitter", pointSize: 22, styles: ["regular"] },
        { kind: "native-font", path: "fonts/native/Lexend/regular.ttf", bytes: 600, sha256: "f".repeat(64), status: "review-only", candidateProfiles: ["x4-pro"], format: "TTF", family: "Lexend", style: "regular" },
        { kind: "native-font", path: "fonts/native/Lexend/bold.ttf", bytes: 700, sha256: "1".repeat(64), status: "review-only", candidateProfiles: ["x4-pro"], format: "TTF", family: "Lexend", style: "bold" },
        { kind: "native-font", path: "fonts/native/Lexend/italic.ttf", bytes: 800, sha256: "2".repeat(64), status: "review-only", candidateProfiles: ["x4-pro"], format: "TTF", family: "Lexend", style: "italic" },
      ],
    }),
  }));
  await page.goto("/");
  await expect(page).toHaveTitle(/Nooir/);
  for (const name of ["Install", "Book tools", "Try", "Hub", "Resources", "Devices", "What's new", "Help"]) {
    await expect(page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name })).toBeVisible();
  }
  await expect(page.getByText("Coming soon", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Resources" }).click();
  await expect(page.getByText(/Official Folio Nooir resource catalog/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Catalog contract" })).toHaveAttribute("href", "https://github.com/toshio2011/folio-nooir/blob/5fa605e48f6ddabed12b2c24d6c6ad4623293ae6/resources/catalogs/README.md");
  await expect(page.getByRole("link", { name: "Pinned review inventory" })).toHaveAttribute("href", "https://github.com/toshio2011/folio-nooir/blob/5fa605e48f6ddabed12b2c24d6c6ad4623293ae6/resources/catalogs/review/inventory.json");
  await expect(page.getByText(/Folio stable and RC catalogs are unpopulated/i)).toBeVisible();
  await expect(page.locator(".resource-pack")).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "x3" })).toContainText("1 entry matches the x3 candidate hint.");
  await expect(page.getByText("languages/fr.yaml")).toBeVisible();
  await expect(page.locator(".resource-review-list a")).toHaveCount(0);
  const fonts = page.getByRole("region", { name: "Font family coverage" });
  await expect(fonts.getByText("Bitter · Bitmap · 2 files")).toBeVisible();
  await fonts.getByText("Bitter · Bitmap · 2 files").click();
  await expect(fonts.getByText("8 pt", { exact: true })).toBeVisible();
  await expect(fonts.getByText("22 pt", { exact: true })).toBeVisible();
  await expect(fonts.getByText("Lexend · Native · 3 files")).toBeVisible();
  await fonts.getByText("Lexend · Native · 3 files").click();
  await expect(fonts.getByText("bold", { exact: true })).toBeVisible();
  await expect(fonts.getByText("italic", { exact: true })).toBeVisible();
  await page.getByRole("region", { name: "Device profile filter" }).locator("select").selectOption("x4pro");
  await fonts.getByText("Test · Native · 1 file").click();
  await expect(fonts.getByText("fonts/native/test.ttf")).toBeVisible();
  await expect(page.getByText("languages/fr.yaml")).toHaveCount(0);
  await expect(page.getByText("No non-font candidate hints are recorded for this profile.")).toBeVisible();
  await page.goto("/");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("offline resource catalog shows cached metadata without package downloads", async ({ page }) => {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: folioReviewInventoryCacheKey,
    value: JSON.stringify({
      schema: "nooir-review-inventory-v1", status: "unsigned-review-only",
      productionPublicationEnabled: false, directInstallationEnabled: false,
      entries: [{ kind: "translation", path: "languages/fr.yaml", bytes: 100, sha256: "a".repeat(64), status: "review-only", candidateProfiles: ["x3"], format: "Nooir flat YAML review" }],
    }),
  });
  await page.route("**/resources/catalogs/review/inventory.json", (route) => route.abort());
  await page.goto("/#resources");
  await expect(page.getByRole("status").filter({ hasText: "Offline: showing saved review metadata only" })).toBeVisible();
  await expect(page.getByText("languages/fr.yaml")).toBeVisible();
  await expect(page.locator(".resource-review-list a")).toHaveCount(0);
  await expect(page.getByText(/resource packages are not cached or available to download/i)).toBeVisible();
});

test("resource download UI verifies bounded synthetic packages before saving them", async ({ page }) => {
  await page.goto("/#resources");
  const fixtures = page.getByRole("region", { name: "Verified download workflow fixtures" });
  await expect(fixtures).toBeVisible();
  await expect(fixtures).toContainText("synthetic");
  const manifest = JSON.parse(readFileSync(new URL("../tests/fixtures/resource-download-v1/fixture-manifest.json", import.meta.url), "utf8")) as {
    entries: Array<{ id: string; filename: string; bytes: number; sha256: string }>;
  };

  for (const entry of manifest.entries) {
    const card = fixtures.locator(".resource-fixture").filter({ hasText: entry.filename });
    const wait = page.waitForEvent("download");
    await card.getByRole("button", { name: `Download ${entry.filename}` }).click();
    const download = await wait;
    expect(download.suggestedFilename()).toBe(entry.filename);
    const bytes = await readFile((await download.path())!);
    expect(bytes.byteLength, entry.id).toBe(entry.bytes);
    expect(createHash("sha256").update(bytes).digest("hex"), entry.id).toBe(entry.sha256);
    await expect(card.getByRole("status")).toContainText("downloaded after size and SHA-256 verification");
  }

  const offline = unzipSync(new Uint8Array(await readFile(new URL("../tests/fixtures/resource-download-v1/offline-bundle.fixture.zip", import.meta.url))));
  expect(JSON.parse(new TextDecoder().decode(offline["manifest.json"]))).toMatchObject({ fixtureOnly: true, complete: false, installable: false });
});

test("local resource import persists in browser storage and filters five device profiles for manual handoff", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#resources");
  const importPanel = page.getByRole("region", { name: "Import resources from this device" });
  await expect(importPanel.getByText(/does not authenticate the source/i)).toBeVisible();
  for (const name of ["XTEINK X3", "Original XTEINK X4", "XTEINK X4 Pro", "XTEINK X4 Classic", "BOOX Picco"]) {
    await expect(importPanel.getByLabel(name)).toBeVisible();
  }

  await page.getByRole("region", { name: "Device profile filter" }).locator("select").selectOption("x4");
  await importPanel.getByLabel("Resource type").selectOption("hyphenation");
  await importPanel.getByLabel("XTEINK X3").uncheck();
  await importPanel.getByLabel("Original XTEINK X4").check();
  await importPanel.getByLabel("BOOX Picco").check();
  await importPanel.locator('input[name="resource-file"]').setInputFiles({
    name: "local-review.cphyph", mimeType: "application/octet-stream", buffer: Buffer.from("local synthetic resource"),
  });
  await importPanel.getByRole("button", { name: "Import to this browser" }).click();
  await expect(importPanel.getByRole("status")).toContainText(/SHA-256 [a-f0-9]{64}/);
  await expect(importPanel.getByText("local-review.cphyph", { exact: true })).toBeVisible();
  await page.reload();

  await page.getByRole("region", { name: "Device profile filter" }).locator("select").selectOption("x4");
  await page.getByRole("region", { name: "Device profile filter" }).locator("select").selectOption("picco");
  const persisted = page.getByRole("region", { name: "Import resources from this device" });
  await expect(persisted.getByText("local-review.cphyph", { exact: true })).toBeVisible();
  await page.getByRole("region", { name: "Device profile filter" }).locator("select").selectOption("x4");
  await expect(persisted.getByText("local-review.cphyph", { exact: true })).toBeVisible();
  await page.getByRole("region", { name: "Device profile filter" }).locator("select").selectOption("x3");
  await expect(persisted.getByText("local-review.cphyph", { exact: true })).toHaveCount(0);

  await page.getByRole("region", { name: "Device profile filter" }).locator("select").selectOption("picco");
  const downloadWait = page.waitForEvent("download");
  await persisted.getByRole("button", { name: "Save for manual handoff" }).click();
  const download = await downloadWait;
  expect(download.suggestedFilename()).toBe("local-review.cphyph");
  expect(await readFile((await download.path())!)).toEqual(Buffer.from("local synthetic resource"));

  page.once("dialog", (dialog) => dialog.accept());
  await persisted.getByRole("button", { name: "Remove" }).click();
  await expect(persisted.getByText("local-review.cphyph", { exact: true })).toHaveCount(0);
});

test("local resource vault v2 migrates an existing v1 package without changing its bytes", async ({ page }) => {
  await page.route("**/resource-v1-seed.html", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>synthetic storage seed</title>" }));
  await page.goto("/resource-v1-seed.html");
  const legacyBytes = Buffer.from("synthetic legacy package");
  const legacyHash = createHash("sha256").update(legacyBytes).digest("hex");
  await page.evaluate(async ({ bytes, hash }) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("nooir-local-resources-v1", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("resources", { keyPath: "id" });
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction("resources", "readwrite");
      transaction.objectStore("resources").put({ id: "legacy-resource", filename: "legacy.cphyph", kind: "hyphenation", bytes: bytes.length,
        sha256: hash, profiles: ["x4"], importedAt: 1, content: new Blob([new Uint8Array(bytes)]) });
      transaction.oncomplete = () => resolve(); transaction.onabort = () => reject(transaction.error);
    });
    db.close();
  }, { bytes: [...legacyBytes], hash: legacyHash });

  await page.goto("/#resources");
  await page.getByRole("region", { name: "Device profile filter" }).locator("select").selectOption("x4");
  const imported = page.getByRole("region", { name: "Import resources from this device" });
  await expect(imported.getByText("legacy.cphyph", { exact: true })).toBeVisible();
  const migrated = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("nooir-local-resources-v1"); open.onsuccess = () => resolve(open.result); open.onerror = () => reject(open.error);
    });
    const transaction = db.transaction(["resources", "contents"], "readonly");
    const [metadata, content] = await Promise.all([
      new Promise<Record<string, unknown>>((resolve, reject) => { const request = transaction.objectStore("resources").get("legacy-resource"); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }),
      new Promise<Blob>((resolve, reject) => { const request = transaction.objectStore("contents").get("legacy-resource"); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }),
    ]);
    const bytes = await content.arrayBuffer();
    const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (value) => value.toString(16).padStart(2, "0")).join("");
    db.close();
    return { metadataHasInlineContent: "content" in metadata, bytes: content.size, digest };
  });
  expect(migrated).toEqual({ metadataHasInlineContent: false, bytes: legacyBytes.length, digest: legacyHash });
  const downloadWait = page.waitForEvent("download");
  await imported.getByRole("button", { name: "Save for manual handoff" }).click();
  const download = await downloadWait;
  expect(await readFile((await download.path())!)).toEqual(legacyBytes);
});

test("device workspace remembers local addresses and uses its synthetic adapter without contacting a reader", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#devices");
  await page.locator("#devices").scrollIntoViewIfNeeded();
  await expect(page.getByText("Reader connections", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Plugin Hub" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Load signed inventory" })).toBeDisabled();

  await page.getByLabel("Reader name").fill("Desk reader");
  await page.getByLabel("Reader IP address or local hostname").fill("http://192.168.4.1/");
  await page.getByLabel("Firmware profile · selected by you").selectOption("crossink");
  await page.getByRole("button", { name: "Save reader" }).click();
  const reader = page.locator(".saved-device-card");
  await expect(reader).toContainText("Desk reader");
  await expect(reader).toContainText("Saved · not connected");
  await expect(reader.getByRole("link", { name: "Open Files" })).toHaveAttribute("href", "http://192.168.4.1/files");
  await expect(reader).toContainText("does not distinguish CrossInk from CrossPoint");
  await page.reload();
  await page.locator("#devices").scrollIntoViewIfNeeded();
  await expect(page.locator(".saved-device-card")).toHaveCount(1);

  await page.getByRole("button", { name: "Load synthetic X4 fixture" }).click();
  await expect(page.getByText("SIMULATION ONLY · no real reader is connected")).toBeVisible();
  await expect(page.getByText("73% · synthetic")).toBeVisible();
  await expect(page.getByText("Synthetic Sample.epub")).toBeVisible();
  const manager = page.getByRole("region", { name: "Synthetic file manager" });
  await page.setViewportSize({ width: 390, height: 1100 });
  await manager.scrollIntoViewIfNeeded();
  await mkdir(new URL("../docs/screenshots/", import.meta.url), { recursive: true });
  await manager.screenshot({ path: new URL("../docs/screenshots/nooir-device-manager-mobile.png", import.meta.url).pathname, animations: "disabled" });

  await manager.getByRole("button", { name: "Large sample collection" }).click();
  await expect(manager.getByText("5,000 entries · page 1 of 100")).toBeVisible();
  await expect(manager.locator(".mock-file-list li")).toHaveCount(50);
  await manager.getByRole("button", { name: "Next page" }).click();
  await expect(manager.getByText("5,000 entries · page 2 of 100")).toBeVisible();
  await manager.getByLabel("Search simulated files").fill("book 04200");
  await expect(manager.getByText("1 entry · page 1 of 1")).toBeVisible();
  await expect(manager.getByText("Synthetic book 04200.epub")).toBeVisible();
  await manager.getByLabel("Search simulated files").fill("");
  await manager.getByRole("button", { name: "Up one folder" }).click();

  await manager.getByLabel("New folder").fill("Current reads");
  await manager.getByRole("button", { name: "Create folder" }).click();
  await expect(manager.getByRole("status").filter({ hasText: "Created Current reads" })).toBeVisible();
  await manager.getByLabel("Select Synthetic Sample.epub").check();
  await manager.getByLabel("Rename selected").fill("Renamed sample.epub");
  await manager.getByRole("button", { name: "Rename", exact: true }).click();
  await manager.getByLabel("Select Renamed sample.epub").check();
  await manager.getByLabel("Move selected to folder").selectOption("/Downloads");
  await manager.getByRole("button", { name: "Move selected" }).click();
  await manager.getByRole("button", { name: "Up one folder" }).click();
  await manager.getByRole("button", { name: "Downloads" }).click();
  await expect(manager.getByText("Renamed sample.epub")).toBeVisible();
  await manager.getByLabel("Select Renamed sample.epub").check();
  page.once("dialog", (dialog) => void dialog.accept());
  await manager.getByRole("button", { name: "Delete selected" }).click();
  await expect(manager.getByText("Renamed sample.epub")).not.toBeVisible();
  expect(requests.some((url) => /192\.168\.4\.1|crosspoint\.local|\/api\/(?:status|files)|ws:\/\//i.test(url))).toBe(false);

  await page.getByRole("button", { name: "Remove saved address" }).click();
  await expect(page.getByText("Saved readers will appear here.")).toBeVisible();
});

test("CrossPoint-compatible plugin executes a local action inside the isolated mobile host", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#devices");
  await page.locator("#devices").scrollIntoViewIfNeeded();
  const picker = page.getByLabel("Select local plugin files");
  await picker.setInputFiles([
    { name: "plugin.js", mimeType: "text/javascript", buffer: Buffer.from("window.CrossPoint.registerPlugin((host,api)=>{const heading=document.createElement('h4');heading.textContent='Local host: '+api.name;host.append(heading);api.registerAction('hello',async args=>({message:'hello from local plugin',value:args.value}));});") },
    { name: "manifest.json", mimeType: "application/json", buffer: Buffer.from('{"title":"Fixture plugin","description":"Synthetic local fixture"}') },
    { name: "note.txt", mimeType: "text/plain", buffer: Buffer.from("local fixture asset") },
  ]);
  const frame = page.frameLocator('iframe[title="Fixture plugin local plugin"]');
  await expect(frame.getByRole("heading", { name: "Local host: local-plugin" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Run hello" })).toBeVisible();
  await page.getByRole("button", { name: "Run hello" }).click();
  await expect(page.locator(".crosspoint-plugin-host").getByRole("status")).toContainText('"message":"hello from local plugin"');
  await page.getByRole("button", { name: "Restart plugin" }).click();
  await expect(frame.getByRole("heading", { name: "Local host: local-plugin" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Run hello" })).toBeVisible();
  await page.getByRole("button", { name: "Save in this browser" }).click();
  await expect(page.locator(".crosspoint-plugin-host").getByRole("status")).toContainText("saved in this browser for offline use");
  await picker.setInputFiles([
    { name: "plugin.js", mimeType: "text/javascript", buffer: Buffer.from("window.CrossPoint.registerPlugin((host,api)=>{const heading=document.createElement('h4');heading.textContent='Updated host: '+api.name;host.append(heading);api.registerAction('hello',async()=>({message:'updated local plugin'}));});") },
    { name: "manifest.json", mimeType: "application/json", buffer: Buffer.from('{"title":"Fixture plugin","description":"Updated local fixture"}') },
  ]);
  await expect(page.getByRole("button", { name: "Update saved plugin" })).toBeVisible();
  await page.getByRole("button", { name: "Update saved plugin" }).click();
  await expect(page.locator(".crosspoint-plugin-host").getByRole("status")).toContainText("saved in this browser for offline use");
  await page.reload();
  await page.locator("#devices").scrollIntoViewIfNeeded();
  const restoredFrame = page.frameLocator('iframe[title="Fixture plugin local plugin"]');
  await expect(restoredFrame.getByRole("heading", { name: "Updated host: local-plugin" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove saved plugin" })).toBeVisible();
  await page.getByRole("button", { name: "Remove saved plugin" }).click();
  await expect(page.locator(".crosspoint-plugin-host").getByRole("status")).toContainText("removed from this browser");
  expect(requests.some((url) => /192\.168\.|localhost:\d+/.test(url))).toBe(false);
  await expect(page.getByText("No device connection", { exact: true })).toBeVisible();
});

test("defers local tools until approached and avoids loading PDF.js for image conversion", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.goto("/");
  await expect(page.getByText(/Nooir Tools load locally when you approach this section/)).toBeAttached();
  expect(requests.some((url) => /\/src\/components\/BookTools\.tsx/.test(url))).toBe(false);

  await page.locator("#tools").scrollIntoViewIfNeeded();
  await expect(page.getByRole("tab", { name: "Universal Book Converter" })).toBeVisible();
  expect(requests.some((url) => /\/src\/components\/BookTools\.tsx/.test(url))).toBe(true);

  const png = await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url));
  await page.locator("#converter-files").setInputFiles({ name: "lazy-image.png", mimeType: "image/png", buffer: png });
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("lazy-image.xtch");
  expect(requests.filter((url) => /pdfjs-dist|pdf\.worker|pdfProcessor/i.test(url))).toEqual([]);
});

test("captures the responsive homepage for visual review", async ({ page }) => {
  await page.route("https://api.github.com/**", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify([{
      id: 1, tag_name: "v1.0.22", name: "MihonNooir 1.0.22", prerelease: false,
      published_at: "2026-10-01T00:00:00Z", html_url: "https://github.com/toshio2011/mihon-nooir/releases/tag/v1.0.22",
      body: "Synthetic visual-review release note.", assets: [],
    }]),
  }));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await expect(page.locator(".release-body").getByText("Synthetic visual-review release note.")).toBeVisible();
  const screenshotDir = new URL("../docs/screenshots/", import.meta.url);
  await mkdir(screenshotDir, { recursive: true });
  await page.screenshot({ path: new URL("nooir-website-desktop.png", screenshotDir).pathname, fullPage: true, animations: "disabled" });
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.screenshot({ path: new URL("nooir-website-dark.png", screenshotDir).pathname, fullPage: true, animations: "disabled" });
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: new URL("nooir-website-mobile.png", screenshotDir).pathname, fullPage: true, animations: "disabled" });
});

test("compares Hub and browser grayscale pages side by side", async ({ page }) => {
  const cases = hubGolden.cases;
  const input = { width: hubGolden.width, height: hubGolden.height, luminanceHex: hubGolden.luminanceHex, cases, modulePath: "/src/tools/xtc.ts" };
  await page.setViewportSize({ width: 1100, height: 820 });
  await page.goto("/");
  const actual = await page.evaluate(async ({ width, height, luminanceHex, cases: goldenCases, modulePath }) => {
    const xtc = await import(modulePath);
    const hex = (value: string) => Uint8Array.from(value.match(/[a-f0-9]{2}/gi) ?? [], (byte) => Number.parseInt(byte, 16));
    const toHex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    const luminance = hex(luminanceHex);
    const rows = goldenCases.map((item) => {
      const format = item.depth === 1 ? "XTC" : "XTCH";
      const page = xtc.quantizeGray(width, height, luminance, item.depth as 1 | 2, item.algorithm as "LEGACY" | "FLOYD_STEINBERG" | "ATKINSON" | "BAYER_8X8" | "THRESHOLD", item.legacyDither);
      return { ...item, format, browserLevels: toHex(page.levels), browserPage: toHex(xtc.encodeXtcPage(page, format)) };
    });

    const wrap = document.createElement("main");
    wrap.style.cssText = "font-family:system-ui,sans-serif;color:#222;background:#f3f0e8;padding:32px;min-height:100vh;box-sizing:border-box";
    const heading = document.createElement("h1"); heading.textContent = "Synthetic Hub ↔ browser core comparison";
    const note = document.createElement("p"); note.textContent = "Same 8 × 8 luminance fixture. This checks grayscale and packed page output only; device image resizing is outside this comparison.";
    wrap.append(heading, note);
    for (const item of rows) {
      const group = document.createElement("section");
      group.style.cssText = "margin:28px 0;padding:20px;border:1px solid #d8d4c9;border-radius:16px;background:#fbfaf6";
      const title = document.createElement("h2"); title.textContent = `${item.format} · ${item.algorithm}${item.algorithm === "LEGACY" ? ` · legacy dithering ${item.legacyDither ? "on" : "off"}` : ""}`;
      const columns = document.createElement("div"); columns.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:24px";
      for (const [label, levelsHex] of [["MihonNooir Hub source output", item.levelsHex], ["Nooir Tools Web output", item.browserLevels]]) {
        const figure = document.createElement("figure"); figure.style.cssText = "margin:0;display:grid;gap:8px;justify-items:center";
        const caption = document.createElement("figcaption"); caption.textContent = label;
        const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
        canvas.style.cssText = "width:320px;height:320px;image-rendering:pixelated;border:1px solid #aaa";
        const ctx = canvas.getContext("2d")!;
        const pixels = new Uint8Array(width * height * 4), levels = hex(levelsHex), max = item.depth === 1 ? 1 : 3;
        for (let i = 0; i < levels.length; i++) { const gray = Math.round(levels[i]! * 255 / max), p = i * 4; pixels[p] = gray; pixels[p + 1] = gray; pixels[p + 2] = gray; pixels[p + 3] = 255; }
        ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels), width, height), 0, 0);
        figure.append(caption, canvas); columns.append(figure);
      }
      group.append(title, columns); wrap.append(group);
    }
    document.body.replaceChildren(wrap);
    return rows.map(({ name, browserLevels, browserPage }) => ({ name, browserLevels, browserPage }));
  }, input);
  expect(actual).toEqual(cases.map((item) => ({ name: item.name, browserLevels: item.levelsHex, browserPage: item.pageHex })));
  await mkdir(new URL("../docs/screenshots/", import.meta.url), { recursive: true });
  await page.screenshot({ path: new URL("../docs/screenshots/conversion-core-parity.png", import.meta.url).pathname, fullPage: true, animations: "disabled" });
});

test("compares Hub JVM and web panel coordinates, order, and source regions", async ({ page }) => {
  const grid = hubPanelFixture.get("panel-grid")!;
  const plan = runHubPanelDetection(grid.grayscale, grid.width, grid.height, true);
  const webRegions = plan.regions.map(({ left, top, right, bottom }) => [left, top, right, bottom]);
  expect(webRegions).toEqual(panelGolden.panelGrid.rtl.regions);
  const orderGray = plan.regions.map((region) => {
    const x = Math.floor((region.left + region.right) / 2);
    const y = Math.floor((region.top + region.bottom) / 2);
    return grid.grayscale[y * grid.width + x];
  });
  expect(orderGray).toEqual([48, 35, 83, 70, 118, 105]);

  const svgImage = Array.from({ length: grid.height }, (_, y) => {
    const row: string[] = [];
    let x = 0;
    while (x < grid.width) {
      const shade = grid.grayscale[y * grid.width + x]!;
      const start = x++;
      while (x < grid.width && grid.grayscale[y * grid.width + x] === shade) x++;
      if (shade !== 255) row.push(`<rect x="${start}" y="${y}" width="${x - start}" height="1" fill="rgb(${shade},${shade},${shade})"/>`);
    }
    return row.join("");
  }).join("");
  const toOverlay = (regions: number[][], color: string) => regions.map((r, index) =>
    `<g fill="none" stroke="${color}" stroke-width="1.4"><rect x="${r[0]}" y="${r[1]}" width="${r[2]! - r[0]!}" height="${r[3]! - r[1]!}"/><text x="${r[0]! + 5}" y="${r[1]! + 18}" fill="${color}" stroke="none" font-size="18" font-weight="700">${index + 1}</text></g>`).join("");
  const referenceRegions = panelGolden.panelGrid.rtl.regions;
  const html = `<!doctype html><meta charset="utf-8"><main><h1>Hub panel geometry parity</h1><p>Same synthetic 300 × 420 grayscale fixture. Red is the JVM golden; blue is the browser's Kotlin/JS build of the pinned Hub source. Numbers show RTL page order and panel coordinates.</p><div class="columns"><section><h2>MihonNooir JVM golden · ${panelGolden.hubCommit.slice(0, 7)}</h2><svg viewBox="0 0 ${grid.width} ${grid.height}"><rect width="100%" height="100%" fill="white"/>${svgImage}${toOverlay(referenceRegions, "#cf3543")}</svg><p>Center shades in export order: ${orderGray.join(" → ")}</p></section><section><h2>Nooir Tools Web · Kotlin/JS</h2><svg viewBox="0 0 ${grid.width} ${grid.height}"><rect width="100%" height="100%" fill="white"/>${svgImage}${toOverlay(webRegions, "#1769aa")}</svg><p>Center shades in export order: ${orderGray.join(" → ")}</p></section></div><p class="note">Geometry comparison only. Source decoding, thumbnail resizing, Android bitmap resampling, page rendering, and file export are separate parity gates.</p></main><style>body{margin:0;background:#f3f0e8;color:#242321;font:16px system-ui,sans-serif}main{padding:28px;max-width:1200px;margin:auto}h1{font-size:32px;margin:0 0 6px}p{line-height:1.45}.columns{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:24px}section{background:#fcfbf7;border:1px solid #d9d4c9;border-radius:16px;padding:16px}h2{font-size:19px}svg{display:block;width:100%;height:auto;border:1px solid #bbb;background:white}.note{margin-top:20px;color:#655f55;font-size:14px}</style>`;
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.setContent(html);
  await expect(page.getByRole("heading", { name: /Hub panel geometry parity/ })).toBeVisible();
  await mkdir(new URL("../docs/screenshots/", import.meta.url), { recursive: true });
  await page.screenshot({ path: new URL("../docs/screenshots/hub-panel-coordinate-parity.png", import.meta.url).pathname, fullPage: true });
});

test("worker converts Hub panel geometry into Android-parity XTCH frames", async ({ page }) => {
  const source = await readFile(new URL("../tests/fixtures/hub-panel-grid-v1.png", import.meta.url));
  const golden = JSON.parse(await readFile(new URL("../tests/fixtures/hub-android-panel-export-xtch-x4-v1.json", import.meta.url), "utf8")) as {
    hubCommit: string; device: string; format: string; source: string; detectionOrder: number[][];
    frames: Array<{ index: number; width: number; height: number; sha256: string }>; bookSha256: string;
  };
  expect(golden.detectionOrder).toEqual(panelGolden.panelGrid.rtl.regions);
  await page.goto("/");
  const result = await page.evaluate(async ({ sourceBytes }) => {
    const worker = new Worker(new URL("/src/tools/conversionWorker.ts", location.origin), { type: "module" });
    try {
      return await new Promise<{ bytes: number[]; details: { pageCount: number } }>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("Hub panel conversion worker timed out.")), 30_000);
        worker.addEventListener("message", (event: MessageEvent) => {
          if (event.data.id !== "hub-panel-parity") return;
          if (event.data.type === "error") { clearTimeout(timeout); reject(new Error(event.data.message)); }
          if (event.data.type === "result") {
            clearTimeout(timeout);
            resolve({ bytes: Array.from(new Uint8Array(event.data.bytes)), details: event.data.details });
          }
        });
        worker.postMessage({
          id: "hub-panel-parity", action: "convert",
          file: new File([Uint8Array.from(sourceBytes)], "hub-panel-grid-v1.png", { type: "image/png" }),
          device: "x4", format: "XTCH", title: "hub-panel-grid-v1", dither: false, renderAlgorithm: "THRESHOLD",
          manga: {
            layout: "PAGED", cropWhiteMargins: false, splitSpreads: false, rightToLeft: true,
            orientation: "AUTO_FIT", overlapPercent: 0, panelMode: "PANEL_BY_PANEL",
            showFullPageBeforeSplits: true, contextPeekPercent: 0, enlargeOversizedSplits: false,
            minimumScreenFillPercent: 50, keepChapterFirstPageWhole: false,
          },
        });
      });
    } finally { worker.terminate(); }
  }, { sourceBytes: Array.from(source) });
  const actualBook = Uint8Array.from(result.bytes);
  const inspection = inspectXtcBook(actualBook, 10);
  expect(inspection).toMatchObject({ format: "XTCH", pageCount: golden.frames.length, width: 480, height: 800 });
  expect(result.details.pageCount).toBe(golden.frames.length);
  const view = new DataView(actualBook.buffer, actualBook.byteOffset, actualBook.byteLength);
  const table = Number(view.getBigUint64(24, true));
  const pageHashes = Array.from({ length: view.getUint16(6, true) }, (_, index) => {
    const at = table + index * 16;
    const offset = Number(view.getBigUint64(at, true)), length = view.getUint32(at + 8, true);
    return createHash("sha256").update(actualBook.subarray(offset, offset + length)).digest("hex");
  });
  expect(pageHashes).toEqual(golden.frames.map((frame) => frame.sha256));
  const androidBook = new Uint8Array(await readFile(new URL("../tests/fixtures/hub-android-panel-book-xtch-x4-v1.bin", import.meta.url)));
  expect(actualBook).toHaveLength(androidBook.length);
  let differences = 0;
  for (let index = 0; index < actualBook.length; index++) if ((index < 296 || index > 299) && actualBook[index] !== androidBook[index]) differences++;
  expect(differences).toBe(0);
});

test("worker preserves Android BitmapFactory pixel orientation for EXIF-tagged JPEGs", async ({ page }) => {
  const jpeg = await readFile(new URL("../tests/fixtures/hub-smart-compression-android-v1/jpeg-95.jpg", import.meta.url));
  const oriented = withExifOrientation(jpeg, 6);
  await page.goto("/");
  const outputBooks = await page.evaluate(async ({ plain, exif }) => {
    const convert = (bytes: number[], format: string) => new Promise<number[]>((resolve, reject) => {
      const worker = new Worker(new URL("/src/tools/conversionWorker.ts", location.origin), { type: "module" });
      const timeout = window.setTimeout(() => { worker.terminate(); reject(new Error("EXIF parity worker timed out.")); }, 20_000);
      worker.addEventListener("message", (event: MessageEvent) => {
        if (event.data.id !== "exif-bitmapfactory-parity") return;
        if (event.data.type === "error") { clearTimeout(timeout); worker.terminate(); reject(new Error(event.data.message)); }
        if (event.data.type === "result") { clearTimeout(timeout); const result = Array.from(new Uint8Array(event.data.bytes)); worker.terminate(); resolve(result); }
      });
      worker.postMessage({
        id: "exif-bitmapfactory-parity", action: "convert",
        file: new File([Uint8Array.from(bytes)], "same-page.jpg", { type: "image/jpeg" }),
        device: "x4", format, title: "EXIF parity", dither: false, renderAlgorithm: "THRESHOLD",
        manga: { layout: "PAGED", cropWhiteMargins: false, splitSpreads: false, rightToLeft: false,
          orientation: "PORTRAIT", overlapPercent: 0, panelMode: "OFF", showFullPageBeforeSplits: false,
          contextPeekPercent: 0, enlargeOversizedSplits: false, minimumScreenFillPercent: 50, keepChapterFirstPageWhole: false },
      });
    });
    const books: number[][] = [];
    for (const format of ["XTC", "CBZ", "EPUB2", "EPUB3"]) books.push(await convert(plain, format), await convert(exif, format));
    return books;
  }, { plain: Array.from(jpeg), exif: Array.from(oriented) });
  const xtcPageHashes = (bytes: number[]) => {
    const book = Uint8Array.from(bytes), view = new DataView(book.buffer, book.byteOffset, book.byteLength), table = Number(view.getBigUint64(24, true));
    return Array.from({ length: view.getUint16(6, true) }, (_, index) => {
      const entry = table + index * 16, offset = Number(view.getBigUint64(entry, true)), length = view.getUint32(entry + 8, true);
      return createHash("sha256").update(book.subarray(offset, offset + length)).digest("hex");
    });
  };
  const zipPageHash = (bytes: number[]) => {
    const entries = unzipSync(Uint8Array.from(bytes)), path = Object.keys(entries).find((name) => /(?:pages|images)\/p00001\.(?:png|jpg)$/.test(name));
    expect(path).toBeTruthy();
    return createHash("sha256").update(entries[path!]!).digest("hex");
  };
  expect(xtcPageHashes(outputBooks[1]!)).toEqual(xtcPageHashes(outputBooks[0]!));
  expect(zipPageHash(outputBooks[3]!)).toBe(zipPageHash(outputBooks[2]!));
  expect(zipPageHash(outputBooks[5]!)).toBe(zipPageHash(outputBooks[4]!));
  expect(zipPageHash(outputBooks[7]!)).toBe(zipPageHash(outputBooks[6]!));
});

test("worker creates a profile-raster CBZ with Hub-compatible ComicInfo members", async ({ page }) => {
  const source = await readFile(new URL("../tests/fixtures/hub-render-source-v1.png", import.meta.url));
  await page.goto("/");
  const result = await page.evaluate(async ({ sourceBytes }) => {
    const worker = new Worker(new URL("/src/tools/conversionWorker.ts", location.origin), { type: "module" });
    try {
      return await new Promise<{ bytes: number[]; details: { format: string; pageCount: number; width: number; height: number } }>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("CBZ conversion worker timed out.")), 30_000);
        worker.addEventListener("message", (event: MessageEvent) => {
          if (event.data.id !== "hub-cbz-parity") return;
          if (event.data.type === "error") { clearTimeout(timeout); reject(new Error(event.data.message)); }
          if (event.data.type === "result") {
            clearTimeout(timeout);
            resolve({ bytes: Array.from(new Uint8Array(event.data.bytes)), details: event.data.details });
          }
        });
        worker.postMessage({
          id: "hub-cbz-parity", action: "convert",
          file: new File([Uint8Array.from(sourceBytes)], "cover.png", { type: "image/png" }),
          device: "x4", format: "CBZ", title: "CBZ parity fixture", dither: false, renderAlgorithm: "THRESHOLD",
          manga: {
            layout: "PAGED", cropWhiteMargins: false, splitSpreads: false, rightToLeft: true,
            orientation: "PORTRAIT", overlapPercent: 0, panelMode: "OFF",
            showFullPageBeforeSplits: false, contextPeekPercent: 0, enlargeOversizedSplits: false,
            minimumScreenFillPercent: 50, keepChapterFirstPageWhole: true,
          },
        });
      });
    } finally { worker.terminate(); }
  }, { sourceBytes: Array.from(source) });
  expect(result.details).toMatchObject({ format: "CBZ", pageCount: 1, width: 480, height: 800 });
  const entries = unzipSync(Uint8Array.from(result.bytes));
  expect(Object.keys(entries)).toEqual(["pages/p00001.png", "ComicInfo.xml", "nooir-metadata.json"]);
  const png = entries["pages/p00001.png"]!;
  expect(new TextDecoder().decode(png.subarray(1, 4))).toBe("PNG");
  const pngView = new DataView(png.buffer, png.byteOffset, png.byteLength);
  expect([pngView.getUint32(16), pngView.getUint32(20)]).toEqual([480, 800]);
  const comicInfo = new TextDecoder().decode(entries["ComicInfo.xml"]);
  expect(comicInfo).toContain("<Title>CBZ parity fixture</Title>");
  expect(comicInfo).toContain("<Series>CBZ parity fixture</Series>");
  expect(comicInfo).toContain("<Manga>YesAndRightToLeft</Manga>");
  expect(comicInfo).toContain('<Page Image="0" Bookmark="cover"/>');
  expect(new TextDecoder().decode(entries["nooir-metadata.json"])).toContain('"title":"CBZ parity fixture"');
});

test("CBZ conversion preserves Hub archive chapter bookmarks and the root cover", async ({ page }) => {
  const source = makeChapteredCbzArchive();
  await page.goto("/");
  const result = await page.evaluate(async ({ sourceBytes }) => {
    const worker = new Worker(new URL("/src/tools/conversionWorker.ts", location.origin), { type: "module" });
    try {
      return await new Promise<{ bytes: number[]; pageCount: number }>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("CBZ chapter worker timed out.")), 20_000);
        worker.addEventListener("message", (event: MessageEvent) => {
          if (event.data.id !== "cbz-chapter-parity") return;
          if (event.data.type === "error") { clearTimeout(timeout); reject(new Error(event.data.message)); }
          if (event.data.type === "result") {
            clearTimeout(timeout);
            resolve({ bytes: Array.from(new Uint8Array(event.data.bytes)), pageCount: event.data.details.pageCount });
          }
        });
        worker.postMessage({
          id: "cbz-chapter-parity", action: "convert",
          file: new File([Uint8Array.from(sourceBytes)], "reader-source.cbz", { type: "application/vnd.comicbook+zip" }),
          device: "x4", format: "CBZ", title: "Custom output title", dither: false, renderAlgorithm: "LEGACY",
          manga: {
            layout: "AUTO", cropWhiteMargins: false, splitSpreads: true, rightToLeft: true,
            orientation: "PORTRAIT", overlapPercent: 8, panelMode: "OFF",
            showFullPageBeforeSplits: false, contextPeekPercent: 0, enlargeOversizedSplits: true,
            minimumScreenFillPercent: 50, keepChapterFirstPageWhole: true,
          },
        });
      });
    } finally { worker.terminate(); }
  }, { sourceBytes: Array.from(source) });
  expect(result.pageCount).toBe(5);
  const output = unzipSync(Uint8Array.from(result.bytes));
  const names = Object.keys(output).filter((name) => name.startsWith("pages/"));
  expect(names).toEqual(Array.from({ length: 5 }, (_, index) => `pages/p${String(index + 1).padStart(5, "0")}.png`));
  const comicInfo = new TextDecoder().decode(output["ComicInfo.xml"]);
  expect(comicInfo).toContain("<Title>Custom output title</Title>");
  expect(comicInfo).toContain('<Page Image="0" Type="FrontCover" Bookmark="Cover"/>');
  expect(comicInfo).toContain('<Page Image="1" Bookmark="reader-source"/>');
  expect(comicInfo).toContain('<Page Image="2" Bookmark="chapter-a"/>');
  expect(comicInfo).toContain('<Page Image="3"/>');
  expect(comicInfo).toContain('<Page Image="4" Bookmark="chapter-b"/>');
  const encoded = names.map((name) => Buffer.from(output[name]!).toString("base64"));
  const centerGrays = await page.evaluate(async (pngPages) => Promise.all(pngPages.map(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not inspect a CBZ output page.");
    context.drawImage(bitmap, 0, 0);
    const gray = context.getImageData(Math.floor(bitmap.width / 2), Math.floor(bitmap.height / 2), 1, 1).data[0];
    bitmap.close();
    return gray;
  })), encoded);
  expect(centerGrays).toEqual([255, 0, 85, 85, 170]);
});

test("EPUB output carries Hub archive chapter boundaries into navigation", async ({ page }) => {
  const source = makeChapteredCbzArchive();
  await page.goto("/");
  const result = await page.evaluate(async ({ sourceBytes }) => {
    const worker = new Worker(new URL("/src/tools/conversionWorker.ts", location.origin), { type: "module" });
    try {
      return await new Promise<{ bytes: number[]; pageCount: number }>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("EPUB chapter worker timed out.")), 20_000);
        worker.addEventListener("message", (event: MessageEvent) => {
          if (event.data.id !== "epub-chapter-parity") return;
          if (event.data.type === "error") { clearTimeout(timeout); reject(new Error(event.data.message)); }
          if (event.data.type === "result") {
            clearTimeout(timeout);
            resolve({ bytes: Array.from(new Uint8Array(event.data.bytes)), pageCount: event.data.details.pageCount });
          }
        });
        worker.postMessage({
          id: "epub-chapter-parity", action: "convert",
          file: new File([Uint8Array.from(sourceBytes)], "reader-source.cbz", { type: "application/vnd.comicbook+zip" }),
          device: "x4", format: "EPUB3", title: "Custom output title", dither: false, renderAlgorithm: "LEGACY",
          manga: {
            layout: "AUTO", cropWhiteMargins: false, splitSpreads: true, rightToLeft: true,
            orientation: "PORTRAIT", overlapPercent: 8, panelMode: "OFF",
            showFullPageBeforeSplits: false, contextPeekPercent: 0, enlargeOversizedSplits: true,
            minimumScreenFillPercent: 50, keepChapterFirstPageWhole: true,
          },
        });
      });
    } finally { worker.terminate(); }
  }, { sourceBytes: Array.from(source) });
  expect(result.pageCount).toBe(5);
  const archive = unzipSync(Uint8Array.from(result.bytes));
  const nav = new TextDecoder().decode(archive["OEBPS/nav.xhtml"]);
  expect(nav).toContain('<li><a href="text/p00001.xhtml">Cover</a></li>');
  expect(nav).toContain('<li><a href="text/p00002.xhtml">reader-source</a></li>');
  expect(nav).toContain('<li><a href="text/p00003.xhtml">chapter-a</a></li>');
  expect(nav).toContain('<li><a href="text/p00005.xhtml">chapter-b</a></li>');
  expect(nav).not.toContain("custom output title</li>");
  expect(new TextDecoder().decode(archive["OEBPS/package.opf"])).toContain('page-progression-direction="rtl"');
});

test("matches Android Hub writer output across profile, format, order and settings combinations", async ({ page }) => {
  test.setTimeout(90_000);
  const matrix = JSON.parse(await readFile(new URL("../tests/fixtures/hub-android-writer-parity-matrix-v1.json", import.meta.url), "utf8")) as {
    hubCommit: string;
    cases: Array<{
      id: string; source: string; device: string; format: "XTC" | "XTCH"; width: number; height: number;
      panelMode: "ROW_BY_ROW" | "PANEL_BY_PANEL"; overlapPercent: number;
      rowDetectionFallback: boolean | null; sourceFrames: number[][];
      rightToLeft: boolean; orientation: string; showFullPageBeforeSplits: boolean; contextPeekPercent: number;
      enlargeOversizedSplits: boolean; minimumScreenFillPercent: number; keepChapterFirstPageWhole: boolean;
      dither: boolean; renderAlgorithm: string;
      outputPages: Array<{ index: number; width: number; height: number; sha256: string }>;
      normalizedBookSha256: string;
    }>;
  };
  const sourceNames = [...new Set(matrix.cases.map((item) => item.source))];
  const sourceFiles = Object.fromEntries(await Promise.all(sourceNames.map(async (name) => [
    name, Buffer.from(await readFile(new URL(`../tests/fixtures/${name}`, import.meta.url))).toString("base64"),
  ])));
  await page.goto("/");
  const actual = await page.evaluate(async ({ cases, sourceFiles }) => {
    const decode = (value: string) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
    const digest = async (bytes: Uint8Array) => {
      const copy = new Uint8Array(bytes.byteLength); copy.set(bytes);
      return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", copy.buffer as ArrayBuffer)), (byte) => byte.toString(16).padStart(2, "0")).join("");
    };
    const results = [];
    for (const item of cases) {
      const source = decode(sourceFiles[item.source]!);
      let rowDetectionFallback: boolean | null = null;
      let sourceFrames: number[][] = [];
      if (item.panelMode === "ROW_BY_ROW") {
        const { runHubRowDetection, runHubSourceRegions } = await import("../src/tools/hubPanel");
        const bitmap = await createImageBitmap(new Blob([source]));
        try {
          const scale = Math.min(1, 600 / bitmap.width, 900 / bitmap.height);
          const thumbWidth = Math.max(1, Math.trunc(bitmap.width * scale));
          const thumbHeight = Math.max(1, Math.trunc(bitmap.height * scale));
          const canvas = new OffscreenCanvas(thumbWidth, thumbHeight);
          const context = canvas.getContext("2d", { willReadFrequently: true });
          if (!context) throw new Error("Could not make the synthetic Android row thumbnail.");
          context.imageSmoothingEnabled = true; context.imageSmoothingQuality = "low";
          context.drawImage(bitmap, 0, 0, thumbWidth, thumbHeight);
          const rgba = context.getImageData(0, 0, thumbWidth, thumbHeight).data;
          const gray = new Uint8Array(thumbWidth * thumbHeight);
          for (let index = 0; index < gray.length; index++) {
            const offset = index * 4, alpha = rgba[offset + 3]!;
            const luminance = Math.trunc((rgba[offset]! * 299 + rgba[offset + 1]! * 587 + rgba[offset + 2]! * 114) / 1000);
            gray[index] = Math.trunc((luminance * alpha + 255 * (255 - alpha)) / 255);
          }
          const plan = runHubRowDetection(gray, thumbWidth, thumbHeight);
          rowDetectionFallback = plan.usedFullPageFallback;
          const rows = runHubSourceRegions(plan, thumbWidth, thumbHeight, bitmap.width, bitmap.height, item.overlapPercent);
          const frames = item.showFullPageBeforeSplits && rows.length > 1
            ? [{ left: 0, top: 0, right: bitmap.width, bottom: bitmap.height }, ...rows]
            : rows;
          sourceFrames = frames.map(({ left, top, right, bottom }) => [left, top, right, bottom]);
        } finally { bitmap.close(); }
      }
      const worker = new Worker(new URL("/src/tools/conversionWorker.ts", location.origin), { type: "module" });
      try {
        const converted = await new Promise<{ bytes: Uint8Array; details: { pageCount: number; width: number; height: number } }>((resolve, reject) => {
          const timeout = window.setTimeout(() => reject(new Error(`Hub parity worker timed out for ${item.id}.`)), 30_000);
          worker.addEventListener("message", (event: MessageEvent) => {
            if (event.data.id !== item.id) return;
            if (event.data.type === "error") { clearTimeout(timeout); reject(new Error(event.data.message)); }
            if (event.data.type === "result") { clearTimeout(timeout); resolve({ bytes: new Uint8Array(event.data.bytes), details: event.data.details }); }
          });
          worker.postMessage({
            id: item.id, action: "convert",
            file: new File([source], item.source, { type: "image/png" }),
            device: item.device, format: item.format, title: item.id, dither: item.dither, renderAlgorithm: item.renderAlgorithm,
            manga: {
              layout: "PAGED", cropWhiteMargins: false, splitSpreads: false, rightToLeft: item.rightToLeft,
              orientation: item.orientation, overlapPercent: item.overlapPercent, panelMode: item.panelMode,
              showFullPageBeforeSplits: item.showFullPageBeforeSplits, contextPeekPercent: item.contextPeekPercent,
              enlargeOversizedSplits: item.enlargeOversizedSplits, minimumScreenFillPercent: item.minimumScreenFillPercent,
              keepChapterFirstPageWhole: item.keepChapterFirstPageWhole,
            },
          });
        });
        const bytes = converted.bytes;
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        const magic = new TextDecoder().decode(bytes.subarray(0, 4));
        const format = magic === "XTC\0" ? "XTC" : magic === "XTCH" ? "XTCH" : "unknown";
        const count = view.getUint16(6, true), table = Number(view.getBigUint64(24, true));
        const outputPages = [];
        for (let index = 0; index < count; index++) {
          const at = table + index * 16, offset = Number(view.getBigUint64(at, true)), length = view.getUint32(at + 8, true);
          outputPages.push({ index, width: view.getUint16(at + 12, true), height: view.getUint16(at + 14, true), sha256: await digest(bytes.subarray(offset, offset + length)) });
        }
        const canonical = bytes.slice();
        canonical.fill(0, 296, 300);
        results.push({
          id: item.id, format, width: converted.details.width, height: converted.details.height,
          directionCode: bytes[8]!,
          pageCount: converted.details.pageCount, outputPages, normalizedBookSha256: await digest(canonical),
          rowDetectionFallback, sourceFrames,
        });
      } finally { worker.terminate(); }
    }
    return results;
  }, { cases: matrix.cases, sourceFiles });
  expect(actual).toHaveLength(matrix.cases.length);
  for (const item of matrix.cases) {
    const converted = actual.find((result) => result.id === item.id)!;
    expect(converted.format).toBe(item.format);
    expect(converted.width).toBe(item.width);
    expect(converted.height).toBe(item.height);
    expect(converted.directionCode, `${item.id} serialized reading direction`).toBe(item.rightToLeft ? 1 : 0);
    expect(converted.pageCount).toBe(item.outputPages.length);
    expect(converted.outputPages).toEqual(item.outputPages);
    expect(converted.normalizedBookSha256, `${item.id} complete exported-book SHA-256`).toBe(item.normalizedBookSha256);
    expect(converted.rowDetectionFallback).toBe(item.rowDetectionFallback);
    expect(converted.sourceFrames).toEqual(item.sourceFrames);
  }
});

test("mobile panel controls produce the Android X4 XTCH golden file", async ({ page }) => {
  test.setTimeout(45_000);
  const matrix = JSON.parse(await readFile(new URL("../tests/fixtures/hub-android-writer-parity-matrix-v1.json", import.meta.url), "utf8")) as {
    cases: Array<{
      id: string; device: string; format: "XTC" | "XTCH"; width: number; height: number;
      dither: boolean; renderAlgorithm: string;
      outputPages: Array<{ index: number; width: number; height: number; sha256: string }>;
      normalizedBookSha256: string;
    }>;
  };
  const golden = matrix.cases.find((item) => item.id === "panel-grid-x4-xtch-rtl-default-legacy")!;
  const png = await readFile(new URL("../tests/fixtures/hub-panel-grid-v1.png", import.meta.url));
  await page.setViewportSize({ width: 390, height: 844 });
  await openTools(page);
  const tools = page.locator("#tools");
  await tools.scrollIntoViewIfNeeded();
  await expect(page.getByRole("tab", { name: "Universal Book Converter" })).toBeVisible();
  await page.locator("button.mobile-settings-launch").click();
  const settings = page.getByRole("dialog", { name: "Conversion settings" });
  await settings.getByLabel("Rendering style").selectOption("ATKINSON");
  await expect(settings.getByRole("status")).toContainText("full Hub parity is not established");
  await settings.getByLabel("Rendering style").selectOption("LEGACY");
  await settings.locator("summary").click();
  await settings.getByLabel("Panel mode").selectOption("PANEL_BY_PANEL");
  await settings.getByLabel("Context Peek").selectOption("4");
  await settings.getByLabel("Show full page before panel frames").check();
  await settings.getByLabel("Keep chapter opening page whole").uncheck();
  const screenshotDirectory = new URL("../docs/screenshots/", import.meta.url);
  await mkdir(screenshotDirectory, { recursive: true });
  await page.screenshot({ path: new URL("nooir-tools-mobile-panel-settings.png", screenshotDirectory).pathname, fullPage: true, animations: "disabled" });
  await settings.getByRole("button", { name: "Done" }).click();
  await page.locator("#converter-title").fill(golden.id);
  await page.locator("#converter-files").setInputFiles({ name: "hub-panel-grid-v1.png", mimeType: "image/png", buffer: png });
  const toolsShell = page.locator(".book-tools-shell");
  await toolsShell.evaluate((element) => element.scrollIntoView({ block: "start", behavior: "auto" }));
  await expect(toolsShell).toBeInViewport();
  await expect(page.locator(".mobile-action-bar")).toBeVisible();
  await page.getByRole("button", { name: "Convert next item" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Converted file is ready" })).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: new URL("nooir-tools-mobile-panel-output.png", screenshotDirectory).pathname, fullPage: true, animations: "disabled" });
  const downloadWait = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save converted file" }).click();
  const download = await downloadWait;
  expect(download.suggestedFilename()).toBe(`${golden.id}.xtch`);
  const path = await download.path();
  const book = new Uint8Array(await readFile(path!));
  expect(inspectXtcBook(book, 10)).toMatchObject({ format: golden.format, pageCount: golden.outputPages.length, width: golden.width, height: golden.height });
  const view = new DataView(book.buffer, book.byteOffset, book.byteLength);
  const table = Number(view.getBigUint64(24, true));
  const pageHashes = Array.from({ length: view.getUint16(6, true) }, (_, index) => {
    const at = table + index * 16, offset = Number(view.getBigUint64(at, true)), length = view.getUint32(at + 8, true);
    return { index, width: view.getUint16(at + 12, true), height: view.getUint16(at + 14, true), sha256: createHash("sha256").update(book.subarray(offset, offset + length)).digest("hex") };
  });
  expect(pageHashes).toEqual(golden.outputPages);
  const canonical = book.slice(); canonical.fill(0, 296, 300);
  expect(createHash("sha256").update(canonical).digest("hex")).toBe(golden.normalizedBookSha256);
});

test("mobile orientation setting exports the Android landscape X3 and X4 goldens", async ({ page }) => {
  test.setTimeout(45_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await openTools(page);
  await page.locator("button.mobile-settings-launch").click();
  const settings = page.getByRole("dialog", { name: "Conversion settings" });
  await settings.locator("details").first().locator("summary").click();
  await expect(settings.getByLabel("Page orientation").locator("option[value=LANDSCAPE]")).toContainText("Chromium raster checked · WebKit pending");
  await expect(settings.getByText(/WebKit raster parity remains open, including row conversion/)).toBeVisible();
  await settings.getByLabel("Page orientation").selectOption("LANDSCAPE");
  await expect(settings.getByLabel("Page orientation")).toHaveValue("LANDSCAPE");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("nooir-panel-settings-v1") || "{}").orientation)).toBe("LANDSCAPE");
  const screenshots = new URL("../docs/screenshots/", import.meta.url);
  await mkdir(screenshots, { recursive: true });
  await page.screenshot({ path: new URL("nooir-tools-mobile-landscape-settings.png", screenshots).pathname, fullPage: true, animations: "disabled" });
  await settings.getByRole("button", { name: "Done" }).click();
  await page.locator("#converter-device").selectOption("x3");
  await page.locator("button.mobile-settings-launch").click();
  const x3Settings = page.getByRole("dialog", { name: "Conversion settings" });
  await x3Settings.locator("details").first().locator("summary").click();
  await expect(x3Settings.getByLabel("Page orientation")).toHaveValue("LANDSCAPE");
  await expect(x3Settings.getByLabel("Page orientation").locator("option[value=LANDSCAPE]")).toBeEnabled();
  await x3Settings.getByRole("button", { name: "Done" }).click();
  const source = await readFile(new URL("../tests/fixtures/hub-smart-compression-line-art-v1/original.png", import.meta.url));
  await page.locator("#converter-format").selectOption("CBZ");
  await page.locator("#converter-title").fill("landscape-x3-golden");
  await page.locator("#converter-files").setInputFiles({ name: "line-art-x3.png", mimeType: "image/png", buffer: source });
  await page.getByRole("button", { name: "Convert next item" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Converted file is ready" })).toBeVisible({ timeout: 15_000 });
  const x3DownloadWait = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save converted file" }).click();
  const x3Download = await x3DownloadWait;
  expect(x3Download.suggestedFilename()).toBe("landscape-x3-golden.cbz");
  const x3Archive = unzipSync(new Uint8Array(await readFile((await x3Download.path())!)));
  const x3Image = x3Archive["pages/p00001.png"]!;
  const expectedX3 = new Uint8Array(await readFile(new URL("../tests/fixtures/hub-android-page-levels-line-art-528x792-landscape-v1.bin", import.meta.url)));
  const x3Pixels = await page.evaluate(async ({ pngBase64, levelsBase64 }) => {
    const png = Uint8Array.from(atob(pngBase64), (character) => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([png], { type: "image/png" }));
    try {
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height), context = canvas.getContext("2d");
      if (!context) throw new Error("Could not inspect X3 landscape output.");
      context.drawImage(bitmap, 0, 0);
      const rgba = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
      const levels = Uint8Array.from(atob(levelsBase64), (character) => character.charCodeAt(0));
      let differingPixels = 0;
      for (let index = 0; index < levels.length; index++) {
        const gray = levels[index]! * 85, offset = index * 4;
        if (rgba[offset] !== gray || rgba[offset + 1] !== gray || rgba[offset + 2] !== gray || rgba[offset + 3] !== 255) differingPixels++;
      }
      return { width: bitmap.width, height: bitmap.height, differingPixels };
    } finally { bitmap.close(); }
  }, { pngBase64: Buffer.from(x3Image).toString("base64"), levelsBase64: Buffer.from(expectedX3).toString("base64") });
  expect(x3Pixels).toEqual({ width: 528, height: 792, differingPixels: 0 });
  await page.locator("#converter-device").selectOption("x4");
  await page.locator("#converter-format").selectOption("XTCH");
  await page.locator("button.mobile-settings-launch").click();
  const x4Settings = page.getByRole("dialog", { name: "Conversion settings" });
  await x4Settings.locator("details").first().locator("summary").click();
  await x4Settings.getByLabel("Page orientation").selectOption("LANDSCAPE");
  await x4Settings.getByRole("button", { name: "Done" }).click();
  await page.locator("#converter-title").fill("landscape-x4-golden");
  await page.locator("#converter-files").setInputFiles({ name: "line-art.png", mimeType: "image/png", buffer: source });
  await page.getByRole("button", { name: "Convert next item" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Converted file is ready" })).toBeVisible({ timeout: 15_000 });
  const waitDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save converted file" }).click();
  const download = await waitDownload;
  expect(download.suggestedFilename()).toBe("landscape-x4-golden.xtch");
  const book = new Uint8Array(await readFile((await download.path())!));
  expect(inspectXtcBook(book, 1)).toMatchObject({ format: "XTCH", pageCount: 1, width: 480, height: 800 });
  const actual = decodeXtchPageLevels(book);
  const expected = new Uint8Array(await readFile(new URL("../tests/fixtures/hub-android-page-levels-line-art-480x800-landscape-v1.bin", import.meta.url)));
  expect(actual.levels).toEqual(expected);
});

test("CBZ and EPUB row exports preserve the Hub oversized-panel page raster", async ({ page }) => {
  test.setTimeout(90_000);
  const source = await readFile(new URL("../tests/fixtures/hub-android-oversized-row-v1.png", import.meta.url));
  const matrix = JSON.parse(await readFile(new URL("../tests/fixtures/hub-android-writer-parity-matrix-v1.json", import.meta.url), "utf8")) as {
    cases: Array<{ id: string; enlargeOversizedSplits: boolean; outputPages: Array<{ width: number; height: number }> }>;
  };
  await page.goto("/");
  for (const golden of matrix.cases.filter((item) => item.id.startsWith("oversized-row-x4-xtch-landscape-"))) {
    const androidBook = new Uint8Array(await readFile(new URL(`../tests/fixtures/hub-android-${golden.id}-book-v1.bin`, import.meta.url)));
    for (const format of ["CBZ", "EPUB2", "EPUB3"] as const) {
      const result = await page.evaluate(async ({ sourceBytes, format, enlarge }) => {
        const worker = new Worker(new URL("/src/tools/conversionWorker.ts", location.origin), { type: "module" });
        try {
          return await new Promise<{ bytes: number[]; details: { pageCount: number } }>((resolve, reject) => {
            const timeout = window.setTimeout(() => reject(new Error(`${format} oversized-row worker timed out.`)), 20_000);
            worker.addEventListener("message", (event: MessageEvent) => {
              if (event.data.id !== "oversized-row-archive-parity") return;
              if (event.data.type === "error") { clearTimeout(timeout); reject(new Error(event.data.message)); }
              if (event.data.type === "result") {
                clearTimeout(timeout);
                resolve({ bytes: Array.from(new Uint8Array(event.data.bytes)), details: event.data.details });
              }
            });
            worker.postMessage({
              id: "oversized-row-archive-parity", action: "convert",
              file: new File([Uint8Array.from(sourceBytes)], "oversized-row.png", { type: "image/png" }),
              device: "x4", format, title: "oversized-row-parity", dither: true, renderAlgorithm: "LEGACY",
              manga: {
                layout: "PAGED", cropWhiteMargins: false, splitSpreads: false, rightToLeft: true,
                orientation: "LANDSCAPE", overlapPercent: 0, panelMode: "ROW_BY_ROW",
                showFullPageBeforeSplits: false, contextPeekPercent: 0,
                enlargeOversizedSplits: enlarge, minimumScreenFillPercent: 50,
                keepChapterFirstPageWhole: false,
              },
            });
          });
        } finally { worker.terminate(); }
      }, { sourceBytes: Array.from(source), format, enlarge: golden.enlargeOversizedSplits });
      expect(result.details.pageCount).toBe(golden.outputPages.length);
      const zip = unzipSync(Uint8Array.from(result.bytes));
      const pageEntries = format === "CBZ"
        ? Object.entries(zip).filter(([name]) => name.startsWith("pages/") && name.endsWith(".png"))
        : readImagePagesFromEpub(zip);
      const pages = pageEntries.map(([, bytes]) => bytes);
      expect(pages).toHaveLength(golden.outputPages.length);
      if (format === "CBZ") {
        const imageNames = Object.keys(zip).filter((name) => name.startsWith("pages/"));
        expect(imageNames).toEqual(golden.outputPages.map((_, index) => `pages/p${String(index + 1).padStart(5, "0")}.png`));
        const comicInfo = new TextDecoder().decode(zip["ComicInfo.xml"]);
        expect(comicInfo).toContain("<Title>oversized-row-parity</Title>");
        expect(comicInfo).toContain(`<PageCount>${golden.outputPages.length}</PageCount>`);
        expect(JSON.parse(new TextDecoder().decode(zip["nooir-metadata.json"]))).toMatchObject({ title: "oversized-row-parity" });
      } else {
        const opf = new TextDecoder().decode(zip["OEBPS/package.opf"]);
        expect(opf).toContain("<dc:title>oversized-row-parity</dc:title>");
        expect(opf.match(/<item id="(?:cover-image|i\d+)" href="images\/p\d{5}\.png"/g)).toHaveLength(golden.outputPages.length);
        expect(pageEntries.map(([name]) => name)).toEqual(golden.outputPages.map((_, index) => `OEBPS/images/p${String(index + 1).padStart(5, "0")}.png`));
      }
      const decoded = await page.evaluate(async (pngs) => Promise.all(pngs.map(async (base64) => {
        const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
        try {
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height), context = canvas.getContext("2d", { willReadFrequently: true })!;
          context.drawImage(bitmap, 0, 0);
          const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
          return { width: bitmap.width, height: bitmap.height, levels: Array.from({ length: bitmap.width * bitmap.height }, (_, i) => Math.round(pixels[i * 4]! / 85)) };
        } finally { bitmap.close(); }
      })), pages.map((bytes) => Buffer.from(bytes).toString("base64")));
      expect(decoded.map(({ width, height }) => ({ width, height }))).toEqual(golden.outputPages.map(({ width, height }) => ({ width, height })));
      decoded.forEach((image, index) => {
        expect(Uint8Array.from(image.levels), `${format} ${golden.id} page ${index} should equal Android QuantizedPage levels`)
          .toEqual(decodeXtchPageLevels(androidBook, index).levels);
      });
    }
  }
});

test("mobile row settings export Android-matched grid, inner-recovery and fallback pages", async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  const matrix = JSON.parse(await readFile(new URL("../tests/fixtures/hub-android-writer-parity-matrix-v1.json", import.meta.url), "utf8")) as {
    cases: Array<{
      id: string; source: string; device: string; format: "XTC" | "XTCH"; width: number; height: number;
      dither: boolean; renderAlgorithm: string; orientation: string;
      sourceFrames: number[][];
      enlargeOversizedSplits: boolean;
      overlapPercent: number;
      outputPages: Array<{ index: number; width: number; height: number; sha256: string }>;
      normalizedBookSha256: string;
    }>;
  };
  const goldens = ["row-grid-x4-xtch-rtl-autofit", "row-grid-x4-xtch-rtl-autofit-no-enlarge", "oversized-row-x4-xtch-landscape-enlarge", "oversized-row-x4-xtch-landscape-no-enlarge", "row-inner-recovery-x4-xtch", "row-textured-x4-xtch-rtl-autofit"]
    .map((id) => matrix.cases.find((item) => item.id === id)!);
  const screenshotDirectory = new URL("../docs/screenshots/", import.meta.url);
  await mkdir(screenshotDirectory, { recursive: true });
  for (const [index, golden] of goldens.entries()) {
    const png = await readFile(new URL(`../tests/fixtures/${golden.source}`, import.meta.url));
    if (index > 0) await page.reload();
    await page.setViewportSize({ width: 390, height: 844 });
    await openTools(page);
    await page.locator("button.mobile-settings-launch").click();
    const settings = page.getByRole("dialog", { name: "Conversion settings" });
    const advanced = settings.locator("details").first();
    if (!(await advanced.evaluate((element) => (element as HTMLDetailsElement).open))) {
      await advanced.locator("summary").click();
    }
    await settings.getByLabel("Panel mode").selectOption("ROW_BY_ROW");
    await settings.getByLabel("Page orientation").selectOption(golden.orientation);
    const rowOverlap = settings.getByLabel("Row overlap");
    if (index > 0) await expect(rowOverlap).toHaveValue(String(goldens[index - 1]!.overlapPercent));
    const epubDirection = settings.getByLabel("EPUB reading direction");
    if (index === 0) await expect(epubDirection).toHaveValue("AUTO");
    else await expect(epubDirection).toHaveValue("LTR");
    if (index === 0) await epubDirection.selectOption("LTR");
    await rowOverlap.selectOption(String(golden.overlapPercent));
    await settings.getByLabel("Row overlap").selectOption(String(golden.overlapPercent));
    await expect(settings.getByLabel("Context Peek")).toBeDisabled();
    const enlargeOversized = settings.getByLabel("Enlarge oversized panels");
    if (index > 0) await expect(enlargeOversized).toBeChecked({ checked: goldens[index - 1]!.enlargeOversizedSplits });
    if (golden.enlargeOversizedSplits) await enlargeOversized.check();
    else await enlargeOversized.uncheck();
    await settings.getByLabel("Keep chapter opening page whole").uncheck();
    if (index === 0) {
      await page.screenshot({ path: new URL("nooir-tools-mobile-row-settings.png", screenshotDirectory).pathname, fullPage: true, animations: "disabled" });
    }
    await settings.getByRole("button", { name: "Done" }).click();
    await page.locator("#converter-title").fill(golden.id);
    await page.locator("#converter-files").setInputFiles({ name: golden.source, mimeType: "image/png", buffer: png });
    const toolsShell = page.locator(".book-tools-shell");
    await toolsShell.evaluate((element) => element.scrollIntoView({ block: "start", behavior: "auto" }));
    await expect(toolsShell).toBeInViewport();
    await expect(page.locator(".mobile-action-bar")).toBeVisible();
    await page.getByRole("button", { name: "Convert next item" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Converted file is ready" })).toBeVisible({ timeout: 15_000 });
    if (golden.id === "row-inner-recovery-x4-xtch") {
      await page.locator(".conversion-preview").screenshot({ path: new URL("nooir-tools-mobile-row-recovery-preview.png", screenshotDirectory).pathname, animations: "disabled" });
    }
    const downloadWait = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save converted file" }).click();
    const download = await downloadWait;
    expect(download.suggestedFilename()).toBe(`${golden.id}.xtch`);
    const path = await download.path();
    const book = new Uint8Array(await readFile(path!));
    let androidBookForByteDiagnostic: Uint8Array | undefined;
    if (golden.id === "row-inner-recovery-x4-xtch") {
      const androidBook = new Uint8Array(await readFile(new URL("../tests/fixtures/hub-android-row-inner-recovery-x4-xtch-book-v1.bin", import.meta.url)));
      androidBookForByteDiagnostic = androidBook;
      for (let pageIndex = 0; pageIndex < golden.outputPages.length; pageIndex++) {
        const actual = decodeXtchPageLevels(book, pageIndex).levels;
        const expected = decodeXtchPageLevels(androidBook, pageIndex).levels;
        let rasterDiagnostic: unknown = null;
        if (pageIndex === 0) {
          const androidRender = (await readFile(new URL("../tests/fixtures/hub-android-row-inner-recovery-x4-xtch-rendered-frame-0-v1.png", import.meta.url))).toString("base64");
          const source = png.toString("base64");
          const frame = golden.sourceFrames[0]!;
          rasterDiagnostic = await page.evaluate(async ({ source, androidRender, frame }) => {
            const image = async (base64: string) => createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
            const [sourceBitmap, referenceBitmap] = await Promise.all([image(source), image(androidRender)]);
            const referenceCanvas = new OffscreenCanvas(referenceBitmap.width, referenceBitmap.height);
            const referenceContext = referenceCanvas.getContext("2d", { willReadFrequently: true })!;
            referenceContext.drawImage(referenceBitmap, 0, 0);
            const expectedPixels = referenceContext.getImageData(0, 0, referenceBitmap.width, referenceBitmap.height).data;
            const [left, top, right, bottom] = frame;
            const viewWidth = 480, viewHeight = 800;
            const scale = Math.fround(Math.min(Math.fround(viewWidth / (right - left)), Math.fround(viewHeight / (bottom - top))));
            const drawWidth = Math.trunc(Math.fround((right - left) * scale));
            const drawHeight = Math.trunc(Math.fround((bottom - top) * scale));
            const x = Math.floor((viewWidth - drawWidth) / 2), y = Math.floor((viewHeight - drawHeight) / 2);
            const results = [];
            for (const quality of ["none", "low", "medium", "high"] as const) {
              const canvas = new OffscreenCanvas(viewWidth, viewHeight);
              const context = canvas.getContext("2d", { willReadFrequently: true })!;
              context.fillStyle = "white"; context.fillRect(0, 0, viewWidth, viewHeight);
              context.imageSmoothingEnabled = quality !== "none";
              if (quality !== "none") context.imageSmoothingQuality = quality;
              context.drawImage(sourceBitmap, left, top, right - left, bottom - top, x, y, drawWidth, drawHeight);
              const actualPixels = context.getImageData(0, 0, viewWidth, viewHeight).data;
              let rgbPixelsDiffer = 0, grayPixelsDiffer = 0, maxGrayDelta = 0, sumGrayDelta = 0;
              const firstMismatches: Array<{ x: number; y: number; expected: number[]; actual: number[] }> = [];
              for (let pixel = 0; pixel < viewWidth * viewHeight; pixel++) {
                const at = pixel * 4;
                const expectedGray = Math.trunc((expectedPixels[at]! * 299 + expectedPixels[at + 1]! * 587 + expectedPixels[at + 2]! * 114) / 1000);
                const actualGray = Math.trunc((actualPixels[at]! * 299 + actualPixels[at + 1]! * 587 + actualPixels[at + 2]! * 114) / 1000);
                const delta = Math.abs(expectedGray - actualGray);
                if (expectedPixels[at] !== actualPixels[at] || expectedPixels[at + 1] !== actualPixels[at + 1] || expectedPixels[at + 2] !== actualPixels[at + 2]) rgbPixelsDiffer++;
                if (delta) grayPixelsDiffer++;
                if (delta && firstMismatches.length < 5) firstMismatches.push({
                  x: pixel % viewWidth, y: Math.floor(pixel / viewWidth),
                  expected: Array.from(expectedPixels.subarray(at, at + 3)),
                  actual: Array.from(actualPixels.subarray(at, at + 3)),
                });
                maxGrayDelta = Math.max(maxGrayDelta, delta); sumGrayDelta += delta;
              }
              results.push({ quality, rgbPixelsDiffer, grayPixelsDiffer, maxGrayDelta, meanGrayDelta: Number((sumGrayDelta / (viewWidth * viewHeight)).toFixed(3)), firstMismatches });
            }
            const sourceCanvas = new OffscreenCanvas(sourceBitmap.width, sourceBitmap.height);
            const sourceContext = sourceCanvas.getContext("2d", { willReadFrequently: true })!;
            sourceContext.drawImage(sourceBitmap, 0, 0);
            const sourcePixels = sourceContext.getImageData(0, 0, sourceBitmap.width, sourceBitmap.height).data;
            for (const convention of ["pixel-center", "pixel-edge"] as const) {
              const roundingModes = convention === "pixel-center" ? ["floor", "round", "ceil"] as const : ["round"] as const;
              for (const rounding of roundingModes) {
              let rgbPixelsDiffer = 0, grayPixelsDiffer = 0, maxGrayDelta = 0, sumGrayDelta = 0;
              const firstMismatches: Array<{ x: number; y: number; expected: number[]; actual: number[] }> = [];
              for (let py = y; py < y + drawHeight; py++) for (let px = x; px < x + drawWidth; px++) {
                const offsetX = px - x + (convention === "pixel-center" ? 0.5 : 0);
                const offsetY = py - y + (convention === "pixel-center" ? 0.5 : 0);
                const sx = Math.max(left, Math.min(right - 1, left + offsetX * (right - left) / drawWidth - (convention === "pixel-center" ? 0.5 : 0)));
                const sy = Math.max(top, Math.min(bottom - 1, top + offsetY * (bottom - top) / drawHeight - (convention === "pixel-center" ? 0.5 : 0)));
                const x0 = Math.floor(sx), y0 = Math.floor(sy), x1 = Math.min(right - 1, x0 + 1), y1 = Math.min(bottom - 1, y0 + 1);
                const fx = sx - x0, fy = sy - y0, at = (py * viewWidth + px) * 4;
                const actual = [0, 1, 2].map((channel) => {
                  const p00 = (y0 * sourceBitmap.width + x0) * 4 + channel;
                  const p10 = (y0 * sourceBitmap.width + x1) * 4 + channel;
                  const p01 = (y1 * sourceBitmap.width + x0) * 4 + channel;
                  const p11 = (y1 * sourceBitmap.width + x1) * 4 + channel;
                  const interpolated = (sourcePixels[p00]! * (1 - fx) + sourcePixels[p10]! * fx) * (1 - fy) +
                    (sourcePixels[p01]! * (1 - fx) + sourcePixels[p11]! * fx) * fy;
                  return rounding === "floor" ? Math.floor(interpolated) : rounding === "ceil" ? Math.ceil(interpolated) : Math.round(interpolated);
                });
                const expectedGray = Math.trunc((expectedPixels[at]! * 299 + expectedPixels[at + 1]! * 587 + expectedPixels[at + 2]! * 114) / 1000);
                const actualGray = Math.trunc((actual[0]! * 299 + actual[1]! * 587 + actual[2]! * 114) / 1000);
                const delta = Math.abs(expectedGray - actualGray);
                if (actual.some((value, channel) => value !== expectedPixels[at + channel])) rgbPixelsDiffer++;
                if (delta) grayPixelsDiffer++;
                if (delta && firstMismatches.length < 5) firstMismatches.push({
                  x: px, y: py,
                  expected: Array.from(expectedPixels.subarray(at, at + 3)), actual,
                });
                maxGrayDelta = Math.max(maxGrayDelta, delta); sumGrayDelta += delta;
              }
              results.push({
                quality: `software-${convention}-${rounding}`, rgbPixelsDiffer, grayPixelsDiffer, maxGrayDelta,
                meanGrayDelta: Number((sumGrayDelta / (viewWidth * viewHeight)).toFixed(3)), firstMismatches,
              });
              }
            }
            // Diagnostic-only Android 15 Skia model. Scalar sampling formula from
            // LineageOS/android_external_skia commit 62ba81ac (BSD license).
            // SkBitmapProcState quantizes bilinear weights to 1/16 and combines four
            // premultiplied color samples with
            // the integer coefficients in its scalar filter_and_scale_by_alpha.
            let skiaRgbPixelsDiffer = 0, skiaGrayPixelsDiffer = 0, skiaMaxGrayDelta = 0, skiaSumGrayDelta = 0;
            const skiaFirstMismatches: Array<{ x: number; y: number; expected: number[]; actual: number[] }> = [];
            for (let py = y; py < y + drawHeight; py++) for (let px = x; px < x + drawWidth; px++) {
              const sx = Math.max(left, Math.min(right - 1, left + (px - x + 0.5) * (right - left) / drawWidth - 0.5));
              const sy = Math.max(top, Math.min(bottom - 1, top + (py - y + 0.5) * (bottom - top) / drawHeight - 0.5));
              const x0 = Math.floor(sx), y0 = Math.floor(sy), x1 = Math.min(right - 1, x0 + 1), y1 = Math.min(bottom - 1, y0 + 1);
              const wx = Math.max(0, Math.min(15, Math.floor((sx - x0) * 16)));
              const wy = Math.max(0, Math.min(15, Math.floor((sy - y0) * 16)));
              const xy = wx * wy;
              const weights = [256 - 16 * wy - 16 * wx + xy, 16 * wx - xy, 16 * wy - xy, xy];
              const coords = [y0 * sourceBitmap.width + x0, y0 * sourceBitmap.width + x1,
                y1 * sourceBitmap.width + x0, y1 * sourceBitmap.width + x1];
              const actual = [0, 1, 2].map((channel) => Math.floor(coords.reduce((sum, pixel, index) =>
                sum + sourcePixels[pixel * 4 + channel]! * weights[index]!, 0) / 256));
              const at = (py * viewWidth + px) * 4;
              const expectedGray = Math.trunc((expectedPixels[at]! * 299 + expectedPixels[at + 1]! * 587 + expectedPixels[at + 2]! * 114) / 1000);
              const actualGray = Math.trunc((actual[0]! * 299 + actual[1]! * 587 + actual[2]! * 114) / 1000);
              const delta = Math.abs(expectedGray - actualGray);
              if (actual.some((value, channel) => value !== expectedPixels[at + channel])) skiaRgbPixelsDiffer++;
              if (delta) skiaGrayPixelsDiffer++;
              if (delta && skiaFirstMismatches.length < 5) skiaFirstMismatches.push({
                x: px, y: py, expected: Array.from(expectedPixels.subarray(at, at + 3)), actual,
              });
              skiaMaxGrayDelta = Math.max(skiaMaxGrayDelta, delta); skiaSumGrayDelta += delta;
            }
            results.push({
              quality: "software-skia-android15-4bit", rgbPixelsDiffer: skiaRgbPixelsDiffer,
              grayPixelsDiffer: skiaGrayPixelsDiffer, maxGrayDelta: skiaMaxGrayDelta,
              meanGrayDelta: Number((skiaSumGrayDelta / (viewWidth * viewHeight)).toFixed(3)),
              firstMismatches: skiaFirstMismatches,
            });
            sourceBitmap.close(); referenceBitmap.close();
            return results;
          }, { source, androidRender, frame });
          if (test.info().project.use.browserName === "chromium") {
            const chromiumLow = (rasterDiagnostic as Array<{ quality: string; rgbPixelsDiffer: number }>).find((result) => result.quality === "low");
            expect(chromiumLow, "Chromium low-quality Canvas sampling is the Android Bitmap/Canvas raster control").toMatchObject({ rgbPixelsDiffer: 0 });
          }
        }
        let differences = 0;
        const samples: string[] = [];
        for (let pixel = 0; pixel < expected.length; pixel++) {
          if (actual[pixel] !== expected[pixel]) {
            differences++;
            if (samples.length < 5) samples.push(`${pixel}:${expected[pixel]}→${actual[pixel]}`);
          }
        }
        expect(differences, `${golden.id} page ${pageIndex}: ${differences}/${expected.length} quantized pixels differ; samples ${samples.join(", ")}; WebKit pre-quantization vs Android RGBA ${JSON.stringify(rasterDiagnostic)}`).toBe(0);
      }
    }
    expect(inspectXtcBook(book, 10)).toMatchObject({ format: golden.format, pageCount: golden.outputPages.length, width: golden.width, height: golden.height });
    const view = new DataView(book.buffer, book.byteOffset, book.byteLength);
    const table = Number(view.getBigUint64(24, true));
    const pageHashes = Array.from({ length: view.getUint16(6, true) }, (_, pageIndex) => {
      const at = table + pageIndex * 16, offset = Number(view.getBigUint64(at, true)), length = view.getUint32(at + 8, true);
      return { index: pageIndex, width: view.getUint16(at + 12, true), height: view.getUint16(at + 14, true), sha256: createHash("sha256").update(book.subarray(offset, offset + length)).digest("hex") };
    });
    if (androidBookForByteDiagnostic && pageHashes.some((page, index) => page.sha256 !== golden.outputPages[index]?.sha256)) {
      const expectedView = new DataView(androidBookForByteDiagnostic.buffer, androidBookForByteDiagnostic.byteOffset, androidBookForByteDiagnostic.byteLength);
      const expectedTable = Number(expectedView.getBigUint64(24, true));
      const differences = pageHashes.map((page, index) => {
        const actualAt = table + index * 16, actualOffset = Number(view.getBigUint64(actualAt, true)), actualLength = view.getUint32(actualAt + 8, true);
        const expectedAt = expectedTable + index * 16, expectedOffset = Number(expectedView.getBigUint64(expectedAt, true)), expectedLength = expectedView.getUint32(expectedAt + 8, true);
        const actualBytes = book.subarray(actualOffset, actualOffset + actualLength);
        const expectedBytes = androidBookForByteDiagnostic!.subarray(expectedOffset, expectedOffset + expectedLength);
        const first = [] as Array<{ offset: number; expected: number; actual: number }>;
        let differingBytes = 0;
        for (let offset = 0; offset < Math.max(actualBytes.length, expectedBytes.length); offset++) {
          if (actualBytes[offset] !== expectedBytes[offset]) {
            differingBytes++;
            if (first.length < 16) first.push({ offset, expected: expectedBytes[offset] ?? -1, actual: actualBytes[offset] ?? -1 });
          }
        }
        return { index, expectedLength, actualLength, differingBytes, first };
      });
      await testInfo.attach("website-vs-android-xtch-page-byte-differences.json", {
        body: Buffer.from(JSON.stringify(differences, null, 2)), contentType: "application/json",
      });
      for (let index = 0; index < pageHashes.length; index++) {
        const actualAt = table + index * 16, actualOffset = Number(view.getBigUint64(actualAt, true)), actualLength = view.getUint32(actualAt + 8, true);
        const expectedAt = expectedTable + index * 16, expectedOffset = Number(expectedView.getBigUint64(expectedAt, true)), expectedLength = expectedView.getUint32(expectedAt + 8, true);
        await testInfo.attach(`website-xtch-page-${index}.bin`, { body: Buffer.from(book.subarray(actualOffset, actualOffset + actualLength)), contentType: "application/octet-stream" });
        await testInfo.attach(`android-xtch-page-${index}.bin`, { body: Buffer.from(androidBookForByteDiagnostic.subarray(expectedOffset, expectedOffset + expectedLength)), contentType: "application/octet-stream" });
      }
    }
    expect(pageHashes).toEqual(golden.outputPages);
    const canonical = book.slice(); canonical.fill(0, 296, 300);
    expect(createHash("sha256").update(canonical).digest("hex")).toBe(golden.normalizedBookSha256);
  }
});

test("matches Android inner-row recovery pixels, coordinates, order and XTCH pages", async ({ page }) => {
  test.setTimeout(90_000);
  const source = await readFile(new URL("../tests/fixtures/hub-inner-recovery-source-v1.png", import.meta.url));
  const metadata = JSON.parse(await readFile(new URL("../tests/fixtures/hub-inner-recovery-source-v1.json", import.meta.url), "utf8")) as {
    width: number; height: number; recoveryRow: { left: number; top: number; right: number; bottom: number };
  };
  const sourcePlan = JSON.parse(await readFile(new URL("../tests/fixtures/hub-android-inner-source-plan-v1.json", import.meta.url), "utf8"));
  const recoveryPlan = JSON.parse(await readFile(new URL("../tests/fixtures/hub-android-inner-recovery-plan-v1.json", import.meta.url), "utf8"));
  const recoveryLtrPlan = JSON.parse(await readFile(new URL("../tests/fixtures/hub-android-inner-recovery-plan-ltr-v1.json", import.meta.url), "utf8"));
  const androidExport = JSON.parse(await readFile(new URL("../tests/fixtures/hub-android-inner-recovery-export-v1.json", import.meta.url), "utf8")) as {
    candidateRow: number[]; sourceFrames: number[][]; outputPages: Array<{ index: number; width: number; height: number; sha256: string }>;
  };
  const androidRgba = new Uint8Array(await readFile(new URL("../tests/fixtures/hub-android-inner-recovery-thumbnail-rgba-v1.bin", import.meta.url)));
  const androidGray = new Uint8Array(await readFile(new URL("../tests/fixtures/hub-android-inner-recovery-thumbnail-gray-v1.bin", import.meta.url)));
  const androidSourceRgbaSha = (await readFile(new URL("../tests/fixtures/hub-android-inner-source-rgba.sha256", import.meta.url), "utf8")).trim();
  const androidSourceThumbGray = new Uint8Array(await readFile(new URL("../tests/fixtures/hub-android-inner-source-thumbnail-gray-v1.bin", import.meta.url)));
  const androidBook = new Uint8Array(await readFile(new URL("../tests/fixtures/hub-android-inner-recovery-book-xtch-x4-v1.bin", import.meta.url)));
  const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
  const sourceBase64 = Buffer.from(source).toString("base64");
  const androidGrayBase64 = Buffer.from(androidGray).toString("base64");
  const androidRgbaSha = sha(androidRgba);
  const androidGraySha = sha(androidGray);
  const androidSourceThumbSha = sha(androidSourceThumbGray);

  await page.goto("/");
  const observed = await page.evaluate(async ({ sourceBase64, androidGrayBase64, row }) => {
    const decodeBase64 = (value: string) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
    const sourceBytes = decodeBase64(sourceBase64);
    const bitmap = await createImageBitmap(new Blob([sourceBytes], { type: "image/png" }));
    const digest = async (bytes: ArrayLike<number>) => {
      const copy = Uint8Array.from(bytes);
      return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", copy.buffer)), (byte) => byte.toString(16).padStart(2, "0")).join("");
    };
    const grayWhiteAlpha = (rgba: Uint8ClampedArray) => {
      const gray = new Uint8Array(rgba.length / 4);
      for (let i = 0; i < gray.length; i++) {
        const p = i * 4, alpha = rgba[p + 3]!;
        const lum = Math.trunc((rgba[p]! * 299 + rgba[p + 1]! * 587 + rgba[p + 2]! * 114) / 1000);
        gray[i] = Math.trunc((lum * alpha + 255 * (255 - alpha)) / 255);
      }
      return gray;
    };
    const sourceCanvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const sourceContext = sourceCanvas.getContext("2d", { willReadFrequently: true })!;
    sourceContext.drawImage(bitmap, 0, 0);
    const sourceRgba = sourceContext.getImageData(0, 0, bitmap.width, bitmap.height).data;
    const sourceGray = grayWhiteAlpha(sourceRgba);
    const thumbScale = Math.min(1, 600 / bitmap.width, 900 / bitmap.height);
    const thumbWidth = Math.max(1, Math.trunc(bitmap.width * thumbScale));
    const thumbHeight = Math.max(1, Math.trunc(bitmap.height * thumbScale));
    const sourceThumbnailCanvas = new OffscreenCanvas(thumbWidth, thumbHeight);
    const sourceThumbnailContext = sourceThumbnailCanvas.getContext("2d", { willReadFrequently: true })!;
    sourceThumbnailContext.imageSmoothingEnabled = true;
    sourceThumbnailContext.imageSmoothingQuality = "low";
    sourceThumbnailContext.drawImage(bitmap, 0, 0, thumbWidth, thumbHeight);
    const sourceThumbnailGray = grayWhiteAlpha(sourceThumbnailContext.getImageData(0, 0, thumbWidth, thumbHeight).data);

    const { runHubPanelDetection, runHubSourceRegions } = await import("../src/tools/hubPanel");
    const { planHubOutputFrames } = await import("../src/tools/hubGeometry");
    const { recoverHubInnerPanels } = await import("../src/tools/hubRecovery");
    const mainPlan = runHubPanelDetection(sourceThumbnailGray, thumbWidth, thumbHeight, true, false);
    const mainSourceRegions = runHubSourceRegions(mainPlan, thumbWidth, thumbHeight, bitmap.width, bitmap.height, 0);
    const recovery = recoverHubInnerPanels(bitmap, row, true);
    if (!recovery?.sourceRegions) throw new Error("Pinned Hub second-look detector rejected the synthetic recovery row.");
    const recoveryLtr = recoverHubInnerPanels(bitmap, row, false);
    if (!recoveryLtr?.sourceRegions) throw new Error("Pinned Hub second-look detector rejected the synthetic LTR recovery row.");
    const recoveredPlan = {
      width: recovery.thumbnail.width,
      height: recovery.thumbnail.height,
      fallback: recovery.plan.usedFullPageFallback,
      preserveSingleFrame: recovery.plan.preserveSingleFrame,
      reason: recovery.plan.reason,
      regions: recovery.plan.regions.map(({ left, top, right, bottom }) => [left, top, right, bottom]),
      sourceRegions: recovery.sourceRegions.map(({ left, top, right, bottom }) => [left, top, right, bottom]),
    };
    const recoveredLtrPlan = {
      width: recoveryLtr.thumbnail.width,
      height: recoveryLtr.thumbnail.height,
      fallback: recoveryLtr.plan.usedFullPageFallback,
      preserveSingleFrame: recoveryLtr.plan.preserveSingleFrame,
      reason: recoveryLtr.plan.reason,
      regions: recoveryLtr.plan.regions.map(({ left, top, right, bottom }) => [left, top, right, bottom]),
      sourceRegions: recoveryLtr.sourceRegions.map(({ left, top, right, bottom }) => [left, top, right, bottom]),
    };

    const options = {
      layout: "PAGED" as const, cropWhiteMargins: false, splitSpreads: false, rightToLeft: true,
      orientation: "AUTO_FIT" as const, overlapPercent: 0, panelMode: "PANEL_BY_PANEL" as const,
      showFullPageBeforeSplits: false, contextPeekPercent: 0, enlargeOversizedSplits: false,
      minimumScreenFillPercent: 50, keepChapterFirstPageWhole: false,
    };
    const candidates: number[][] = [];
    let scratch: OffscreenCanvas | undefined;
    const frames = planHubOutputFrames(sourceGray, bitmap.width, bitmap.height, sourceThumbnailGray,
      thumbWidth, thumbHeight, 480, 800, options, (candidate) => {
        candidates.push([candidate.left, candidate.top, candidate.right, candidate.bottom]);
        const recovered = recoverHubInnerPanels(bitmap, candidate, true, scratch);
        if (!recovered) return null;
        scratch = recovered.thumbnail.canvas;
        return recovered.sourceRegions;
      });
    const frameRegions = frames.map(({ region }) => [region.left, region.top, region.right, region.bottom]);

    const worker = new Worker(new URL("/src/tools/conversionWorker.ts", location.origin), { type: "module" });
    let workerResult: { bytesBase64: string; pageCount: number };
    try {
      workerResult = await new Promise<{ bytesBase64: string; pageCount: number }>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("Android recovery export worker timed out.")), 60_000);
        worker.addEventListener("message", (event: MessageEvent) => {
          if (event.data.id !== "hub-inner-recovery") return;
          if (event.data.type === "error") { clearTimeout(timeout); reject(new Error(event.data.message)); }
          if (event.data.type === "result") {
            clearTimeout(timeout);
            const bytes = new Uint8Array(event.data.bytes);
            let binary = "";
            for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
            resolve({ bytesBase64: btoa(binary), pageCount: event.data.details.pageCount });
          }
        });
        worker.postMessage({
          id: "hub-inner-recovery", action: "convert",
          file: new File([sourceBytes], "hub-inner-recovery-source-v1.png", { type: "image/png" }),
          device: "x4", format: "XTCH", title: "hub-inner-recovery-source-v1", dither: false, renderAlgorithm: "THRESHOLD",
          manga: options,
        });
      });
    } finally { worker.terminate(); bitmap.close(); }

    const previewUrl = (gray: Uint8Array, width: number, height: number) => {
      const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
      const context = canvas.getContext("2d")!;
      const rgba = new Uint8ClampedArray(gray.length * 4);
      for (let i = 0; i < gray.length; i++) { const p = i * 4, value = gray[i]!; rgba[p] = rgba[p + 1] = rgba[p + 2] = value; rgba[p + 3] = 255; }
      context.putImageData(new ImageData(rgba, width, height), 0, 0);
      return canvas.toDataURL("image/png");
    };
    return {
      decodedSourceRgbaSha: await digest(sourceRgba),
      sourceThumbnailGraySha: await digest(sourceThumbnailGray),
      recoveryRgbaSha: await digest(recovery.thumbnail.rgba),
      recoveryGraySha: await digest(recovery.thumbnail.grayscale),
      mainPlan: { width: thumbWidth, height: thumbHeight, fallback: mainPlan.usedFullPageFallback,
        preserveSingleFrame: mainPlan.preserveSingleFrame, reason: mainPlan.reason,
        regions: mainPlan.regions.map(({ left, top, right, bottom }) => [left, top, right, bottom]),
        sourceRegions: mainSourceRegions.map(({ left, top, right, bottom }) => [left, top, right, bottom]) },
      recoveryPlan: recoveredPlan,
      recoveryLtrPlan: recoveredLtrPlan,
      candidateRows: candidates,
      frameRegions,
      androidPreview: previewUrl(decodeBase64(androidGrayBase64), recovery.thumbnail.width, recovery.thumbnail.height),
      browserPreview: previewUrl(recovery.thumbnail.grayscale, recovery.thumbnail.width, recovery.thumbnail.height),
      bytesBase64: workerResult.bytesBase64,
      workerPageCount: workerResult.pageCount,
    };
  }, { sourceBase64, androidGrayBase64, row: metadata.recoveryRow });

  expect(observed.decodedSourceRgbaSha).toBe(androidSourceRgbaSha);
  expect(observed.sourceThumbnailGraySha).toBe(androidSourceThumbSha);
  expect(observed.recoveryRgbaSha).toBe(androidRgbaSha);
  expect(observed.recoveryGraySha).toBe(androidGraySha);
  expect(observed.mainPlan).toEqual(sourcePlan);
  expect(observed.recoveryPlan).toEqual(recoveryPlan);
  expect(observed.recoveryLtrPlan).toEqual(recoveryLtrPlan);
  expect(observed.candidateRows).toEqual([androidExport.candidateRow]);
  expect(observed.frameRegions).toEqual(androidExport.sourceFrames);

  const comparisonPage = await page.context().newPage();
  await comparisonPage.setViewportSize({ width: 1180, height: 920 });
  await comparisonPage.setContent(`<!doctype html><meta charset="utf-8"><main><h1>Android inner-panel recovery parity</h1><p>Synthetic row [${androidExport.candidateRow.join(", ")}] · Android and Chromium recovery thumbnails are pixel-identical at 600 × 721. Three XTCH output pages match the pinned Hub frame geometry and page-byte hashes.</p><div><figure><img src="${observed.androidPreview}" alt="Android Bitmap and Canvas recovery thumbnail"><figcaption>MihonNooir Android Bitmap/Canvas · ${androidGray.length.toLocaleString()} grayscale pixels</figcaption></figure><figure><img src="${observed.browserPreview}" alt="Browser recovery thumbnail"><figcaption>Nooir Tools Web · shared Hub Kotlin detector</figcaption></figure></div></main><style>body{margin:0;background:#f3f0e8;color:#242321;font:16px system-ui,sans-serif}main{padding:28px;max-width:1180px;margin:auto}h1{font-size:30px;margin:0 0 8px}p{line-height:1.5}.columns{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:24px}figure{margin:0;background:#fcfbf7;border:1px solid #d9d4c9;border-radius:16px;padding:16px}img{display:block;width:100%;height:auto;image-rendering:pixelated}figcaption{margin-top:12px;font-weight:650}main>div{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:24px}</style>`);
  await mkdir(new URL("../docs/screenshots/", import.meta.url), { recursive: true });
  await comparisonPage.screenshot({ path: new URL("../docs/screenshots/hub-inner-panel-recovery-parity.png", import.meta.url).pathname, fullPage: true });
  await comparisonPage.close();

  const actualBook = Buffer.from(observed.bytesBase64, "base64");
  expect(inspectXtcBook(new Uint8Array(actualBook), 6)).toMatchObject({ format: "XTCH", pageCount: androidExport.outputPages.length, width: 480, height: 800 });
  expect(observed.workerPageCount).toBe(androidExport.outputPages.length);
  const view = new DataView(actualBook.buffer, actualBook.byteOffset, actualBook.byteLength);
  const table = Number(view.getBigUint64(24, true));
  const pageHashes = Array.from({ length: view.getUint16(6, true) }, (_, index) => {
    const at = table + index * 16, offset = Number(view.getBigUint64(at, true)), length = view.getUint32(at + 8, true);
    return createHash("sha256").update(actualBook.subarray(offset, offset + length)).digest("hex");
  });
  expect(pageHashes).toEqual(androidExport.outputPages.map((frame) => frame.sha256));
  expect(actualBook).toHaveLength(androidBook.length);
  let differences = 0;
  for (let i = 0; i < actualBook.length; i++) if ((i < 296 || i > 299) && actualBook[i] !== androidBook[i]) differences++;
  expect(differences).toBe(0);
});

test("transparent source decode, white-alpha composite, grayscale and legacy dither match Android", async ({ page }) => {
  const source = await readFile(new URL("../tests/fixtures/hub-alpha-source-v1.png", import.meta.url));
  const androidSourceRgba = (await readFile(new URL("../tests/fixtures/hub-android-alpha-source-rgba.sha256", import.meta.url), "utf8")).trim();
  const androidCompositedGray = (await readFile(new URL("../tests/fixtures/hub-android-alpha-composited-gray.sha256", import.meta.url), "utf8")).trim();
  const androidPage = new Uint8Array(await readFile(new URL("../tests/fixtures/hub-android-alpha-page-bytes-xtch-x4-v1.bin", import.meta.url)));
  const androidBook = new Uint8Array(await readFile(new URL("../tests/fixtures/hub-android-alpha-book-xtch-x4-v1.bin", import.meta.url)));
  await page.goto("/");
  const hashes = await page.evaluate(async ({ pngBytes }) => {
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(pngBytes)], { type: "image/png" }));
    try {
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      context.drawImage(bitmap, 0, 0);
      const rgba = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
      const gray = new Uint8Array(bitmap.width * bitmap.height);
      for (let index = 0; index < gray.length; index++) {
        const at = index * 4, alpha = rgba[at + 3]!;
        const luminance = Math.trunc((rgba[at]! * 299 + rgba[at + 1]! * 587 + rgba[at + 2]! * 114) / 1000);
        gray[index] = Math.trunc((luminance * alpha + 255 * (255 - alpha)) / 255);
      }
      const digest = async (bytes: ArrayLike<number>) => {
        const copy = Uint8Array.from(bytes);
        return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", copy.buffer)), (byte) => byte.toString(16).padStart(2, "0")).join("");
      };
      return { rgba: await digest(rgba), gray: await digest(gray) };
    } finally { bitmap.close(); }
  }, { pngBytes: Array.from(source) });
  expect(hashes.rgba).toBe(androidSourceRgba);
  expect(hashes.gray).toBe(androidCompositedGray);

  const converted = await page.evaluate(async ({ sourceBytes }) => {
    const worker = new Worker(new URL("/src/tools/conversionWorker.ts", location.origin), { type: "module" });
    try {
      return await new Promise<number[]>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("Transparent-source conversion worker timed out.")), 30_000);
        worker.addEventListener("message", (event: MessageEvent) => {
          if (event.data.id !== "alpha-android-parity") return;
          if (event.data.type === "error") { clearTimeout(timeout); reject(new Error(event.data.message)); }
          if (event.data.type === "result") { clearTimeout(timeout); resolve(Array.from(new Uint8Array(event.data.bytes))); }
        });
        worker.postMessage({
          id: "alpha-android-parity", action: "convert",
          file: new File([Uint8Array.from(sourceBytes)], "hub-alpha-source-v1.png", { type: "image/png" }),
          device: "x4", format: "XTCH", title: "hub-alpha-source-v1", dither: true, renderAlgorithm: "LEGACY",
        });
      });
    } finally { worker.terminate(); }
  }, { sourceBytes: Array.from(source) });
  const actualBook = Uint8Array.from(converted);
  expect(inspectXtcBook(actualBook, 1)).toMatchObject({ format: "XTCH", pageCount: 1, width: 480, height: 800 });
  const view = new DataView(actualBook.buffer, actualBook.byteOffset, actualBook.byteLength);
  const table = Number(view.getBigUint64(24, true)), offset = Number(view.getBigUint64(table, true));
  const length = view.getUint32(table + 8, true);
  expect(actualBook.slice(offset, offset + length)).toEqual(androidPage);
  expect(actualBook).toHaveLength(androidBook.length);
  let differences = 0;
  for (let index = 0; index < actualBook.length; index++) if ((index < 296 || index > 299) && actualBook[index] !== androidBook[index]) differences++;
  expect(differences).toBe(0);
});

test("measures synthetic browser raster drift against Hub's X4 XTCH preview", async ({ page }) => {
  const source = await readFile(new URL("../tests/fixtures/hub-render-source-v1.png", import.meta.url));
  const reference = await readFile(new URL("../tests/fixtures/hub-render-xtch-x4-v1.png", import.meta.url));
  const androidLevels = new Uint8Array(await readFile(new URL("../tests/fixtures/hub-android-page-levels-xtch-x4-v1.bin", import.meta.url)));
  const androidPageBytes = new Uint8Array(await readFile(new URL("../tests/fixtures/hub-android-page-bytes-xtch-x4-v1.bin", import.meta.url)));
  const androidBook = new Uint8Array(await readFile(new URL("../tests/fixtures/hub-android-book-xtch-x4-v1.bin", import.meta.url)));
  const androidSourceSha256 = (await readFile(new URL("../tests/fixtures/hub-android-decoded-source-rgba.sha256", import.meta.url), "utf8")).trim();
  await openTools(page);
  await expect(page.locator("#converter-device")).toHaveValue("x4");
  await expect(page.locator("#converter-format")).toHaveValue("XTCH");
  await page.locator("#converter-files").setInputFiles({
    name: "hub-render-source-v1.png", mimeType: "image/png", buffer: source,
  });
  const downloadWait = page.waitForEvent("download", { timeout: 30_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await downloadWait;
  expect(download.suggestedFilename()).toBe("hub-render-source-v1.xtch");
  const outputPath = await download.path();
  expect(outputPath).toBeTruthy();
  const binaryInspection = inspectXtcBook(new Uint8Array(await readFile(outputPath!)), 1);
  expect(binaryInspection).toMatchObject({ format: "XTCH", pageCount: 1, width: 480, height: 800 });
  const actualBook = new Uint8Array(await readFile(outputPath!));
  const hubPage = decodeXtchPageLevels(actualBook);
  expect(hubPage.levels).toHaveLength(androidLevels.length);
  let androidPixelDifferences = 0;
  for (let i = 0; i < androidLevels.length; i++) if (hubPage.levels[i] !== androidLevels[i]) androidPixelDifferences++;
  const actualPageBytes = extractXtchPageBytes(actualBook);
  expect(actualPageBytes).toEqual(androidPageBytes);
  expect(androidPixelDifferences).toBe(0);
  expect(actualBook).toHaveLength(androidBook.length);
  let fullBookDifferences = 0;
  for (let i = 0; i < actualBook.length; i++) {
    // The browser writer records the current creation time; Hub's golden pins it to zero.
    if ((i < 296 || i > 299) && actualBook[i] !== androidBook[i]) fullBookDifferences++;
  }
  expect(fullBookDifferences).toBe(0);
  const browserSourceSha256 = await page.evaluate(async ({ pngBytes }) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(pngBytes)], { type: "image/png" }));
    try {
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      context.drawImage(bitmap, 0, 0);
      const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", pixels));
      return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
    } finally { bitmap.close(); }
  }, { pngBytes: Array.from(source) });
  console.info("Android BitmapFactory source RGBA SHA-256:", androidSourceSha256, "Chromium source RGBA SHA-256:", browserSourceSha256);
  console.info("Android Bitmap/Canvas vs browser exported XTCH page:", androidPixelDifferences, "of", androidLevels.length, "pixels differ");
  expect(browserSourceSha256).toBe(androidSourceSha256);

  await page.getByRole("tab", { name: "Inspect XTC / XTCH" }).click();
  await page.locator('section[aria-label="Inspect XTC / XTCH output"] input[type="file"]').setInputFiles(outputPath!);
  await expect(page.getByText(/XTCH · 1 pages · 480 × 800px/)).toBeVisible({ timeout: 10_000 });
  const inspectorParity = await page.evaluate(({ decodedPixels }) => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas[aria-label="Page 1"]');
    if (!canvas) throw new Error("The exported XTCH page was not rendered by the inspector.");
    const actual = canvas.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, canvas.width, canvas.height).data;
    let mismatches = 0;
    for (let index = 0; index < decodedPixels.length; index++) if (actual[index * 4] !== decodedPixels[index]) mismatches++;
    return mismatches;
  }, { decodedPixels: Array.from(binaryInspection.thumbnails[0]!.pixels) });
  expect(inspectorParity).toBe(0);
  const actualImage = await page.locator('canvas[aria-label="Page 1"]').evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL("image/png"));
  const comparison = await page.evaluate(async ({ pngBytes }) => {
    const expectedBitmap = await createImageBitmap(new Blob([new Uint8Array(pngBytes)], { type: "image/png" }));
    try {
      const canvas = document.querySelector<HTMLCanvasElement>('canvas[aria-label="Page 1"]');
      if (!canvas) throw new Error("The exported XTCH page was not rendered by the inspector.");
      if (canvas.width !== expectedBitmap.width || canvas.height !== expectedBitmap.height) {
        return { width: canvas.width, height: canvas.height, mismatches: -1, maxDifference: -1 };
      }
      const expectedCanvas = document.createElement("canvas");
      expectedCanvas.width = expectedBitmap.width;
      expectedCanvas.height = expectedBitmap.height;
      const context = expectedCanvas.getContext("2d", { willReadFrequently: true })!;
      context.drawImage(expectedBitmap, 0, 0);
      const expected = context.getImageData(0, 0, expectedCanvas.width, expectedCanvas.height).data;
      const actual = canvas.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, canvas.width, canvas.height).data;
      let mismatches = 0, maxDifference = 0;
      const expectedHistogram = [0, 0, 0, 0], actualHistogram = [0, 0, 0, 0];
      const samples: number[][] = [];
      for (let pixel = 0; pixel < canvas.width * canvas.height; pixel++) {
        const at = pixel * 4;
        const difference = Math.abs(expected[at]! - actual[at]!);
        if (difference) mismatches++;
        maxDifference = Math.max(maxDifference, difference);
        const expectedLevel = Math.round(expected[at]! / 85), actualLevel = Math.round(actual[at]! / 85);
        expectedHistogram[expectedLevel] = expectedHistogram[expectedLevel]! + 1;
        actualHistogram[actualLevel] = actualHistogram[actualLevel]! + 1;
        if (difference && samples.length < 12) samples.push([pixel % canvas.width, Math.floor(pixel / canvas.width), expected[at]!, actual[at]!]);
      }
      return { width: canvas.width, height: canvas.height, mismatches, maxDifference, expectedHistogram, actualHistogram, samples };
    } finally { expectedBitmap.close(); }
  }, { pngBytes: Array.from(reference) });
  expect(comparison).toMatchObject({ width: 480, height: 800 });
  expect(comparison.expectedHistogram?.every((count) => count > 0)).toBe(true);
  expect(comparison.actualHistogram?.every((count) => count > 0)).toBe(true);
  expect(comparison.mismatches).toBeGreaterThan(0);
  expect(comparison.mismatches).toBeLessThan(comparison.width * comparison.height);
  expect(comparison.maxDifference).toBeGreaterThan(0);
  console.info("Hub desktop vs browser resampling is still different on the synthetic X4 fixture:", {
    mismatches: comparison.mismatches,
    pixels: comparison.width * comparison.height,
    maxShadeDifference: comparison.maxDifference,
  });

  const comparisonPage = await page.context().newPage();
  await comparisonPage.setViewportSize({ width: 1180, height: 920 });
  await comparisonPage.setContent(`<!doctype html><meta charset="utf-8"><main><h1>Hub rendered-page comparison</h1><p>Synthetic 613 × 1017 grayscale source · XTEINK X4 · XTCH · 480 × 800 output. ${comparison.mismatches} of ${comparison.width * comparison.height} pixels differ (maximum shade difference ${comparison.maxDifference}). The browser path remains a prototype.</p><div class="columns"><figure><img src="data:image/png;base64,${reference.toString("base64")}" alt="Hub desktop reference rendering"><figcaption>MihonNooir desktop JVM renderer</figcaption></figure><figure><img src="${actualImage}" alt="Browser converted X4 page"><figcaption>Nooir Tools web export inspected from its actual XTCH file</figcaption></figure></div></main><style>body{margin:0;background:#f3f0e8;color:#242321;font:16px system-ui,sans-serif}main{padding:28px;max-width:1120px;margin:auto}h1{font-size:30px;margin:0 0 8px}p{line-height:1.5}.columns{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:24px}figure{margin:0;background:#fcfbf7;border:1px solid #d9d4c9;border-radius:16px;padding:16px}img{display:block;width:100%;height:auto;image-rendering:pixelated}figcaption{margin-top:12px;font-weight:650}</style>`);
  await mkdir(new URL("../docs/screenshots/", import.meta.url), { recursive: true });
  await comparisonPage.screenshot({ path: new URL("../docs/screenshots/hub-raster-page-difference.png", import.meta.url).pathname, fullPage: true });
  const androidPreview = await comparisonPage.evaluate(({ shades }) => {
    const canvas = document.createElement("canvas"); canvas.width = 480; canvas.height = 800;
    const pixels = new Uint8ClampedArray(shades.length * 4);
    for (let i = 0; i < shades.length; i++) { const at = i * 4; pixels[at] = pixels[at + 1] = pixels[at + 2] = shades[i]! * 85; pixels[at + 3] = 255; }
    canvas.getContext("2d")!.putImageData(new ImageData(pixels, 480, 800), 0, 0);
    return canvas.toDataURL("image/png");
  }, { shades: Array.from(androidLevels) });
  await comparisonPage.setContent(`<!doctype html><meta charset="utf-8"><main><h1>Android Bitmap/Canvas parity</h1><p>Synthetic 613 × 1017 source · XTEINK X4 · XTCH · 480 × 800 output. Decoded source RGBA, all ${androidPixelDifferences.toLocaleString()} rendered pixels, and the complete XTCH page bytes match the Android reference.</p><div class="columns"><figure><img src="${androidPreview}" alt="Android Bitmap and Canvas reference page"><figcaption>MihonNooir AndroidPageSource · Robolectric native graphics</figcaption></figure><figure><img src="${actualImage}" alt="Browser exported page"><figcaption>Nooir Tools Web · actual inspected XTCH export</figcaption></figure></div></main><style>body{margin:0;background:#f3f0e8;color:#242321;font:16px system-ui,sans-serif}main{padding:28px;max-width:1120px;margin:auto}h1{font-size:30px;margin:0 0 8px}p{line-height:1.5}.columns{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:24px}figure{margin:0;background:#fcfbf7;border:1px solid #d9d4c9;border-radius:16px;padding:16px}img{display:block;width:100%;height:auto;image-rendering:pixelated}figcaption{margin-top:12px;font-weight:650}</style>`);
  await comparisonPage.screenshot({ path: new URL("../docs/screenshots/hub-raster-android-parity.png", import.meta.url).pathname, fullPage: true });
  await comparisonPage.close();
});

function decodeXtchPageLevels(book: Uint8Array, pageIndex = 0): { width: number; height: number; levels: Uint8Array } {
  const view = new DataView(book.buffer, book.byteOffset, book.byteLength);
  const table = Number(view.getBigUint64(24, true));
  const pageTableEntry = table + pageIndex * 16;
  const pageOffset = Number(view.getBigUint64(pageTableEntry, true));
  const pageLength = view.getUint32(pageTableEntry + 8, true);
  const width = view.getUint16(pageTableEntry + 12, true), height = view.getUint16(pageTableEntry + 14, true);
  const page = book.subarray(pageOffset, pageOffset + pageLength);
  const columnBytes = Math.ceil(height / 8), plane = width * columnBytes;
  const grayMap = [3, 1, 2, 0] as const, levels = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const at = 22 + (width - 1 - x) * columnBytes + (y >> 3), mask = 0x80 >>> (y % 8);
    const packed = ((page[at]! & mask) ? 2 : 0) | ((page[at + plane]! & mask) ? 1 : 0);
    levels[y * width + x] = grayMap.indexOf(packed as (typeof grayMap)[number]);
  }
  return { width, height, levels };
}

function extractXtchPageBytes(book: Uint8Array): Uint8Array {
  const view = new DataView(book.buffer, book.byteOffset, book.byteLength);
  const table = Number(view.getBigUint64(24, true)), offset = Number(view.getBigUint64(table, true));
  return book.slice(offset, offset + view.getUint32(table + 8, true));
}

test("mobile navigation opens and reaches the converter", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const opener = page.getByRole("button", { name: "Open navigation" });
  await opener.click();
  await expect(page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Book tools" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(opener).toHaveAttribute("aria-expanded", "false");
  await expect(opener).toBeFocused();
  await opener.click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Book tools" }).click();
  await expect(page.getByRole("heading", { name: /Your books stay/ })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Universal Book Converter" })).toBeVisible();
});

test("USB serial console bounds, filters, pauses and downloads sanitized mock logs", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    let controller: ReadableStreamDefaultController<Uint8Array> | undefined;
    Object.defineProperty(navigator, "serial", {
      configurable: true,
      value: { requestPort: async () => ({
        open: async () => undefined,
        close: async () => undefined,
        readable: new ReadableStream<Uint8Array>({ start(value) { controller = value; } }),
      }) },
    });
    Object.defineProperty(window, "__pushSerialMock", {
      value: (text: string) => controller?.enqueue(new TextEncoder().encode(text)),
    });
  });
  await openInstaller(page);
  await page.getByText("Read-only USB serial console").click();
  await page.getByRole("button", { name: "Connect receive-only" }).click();
  const log = page.getByRole("log", { name: "Sanitized serial output" });
  await page.evaluate(() => (window as unknown as Window & { __pushSerialMock(text: string): void }).__pushSerialMock("BOOT start\npass"));
  await expect(log).not.toContainText("pass");
  await page.evaluate(() => (window as unknown as Window & { __pushSerialMock(text: string): void }).__pushSerialMock("word=private secret\nSSID: private network\n"));
  await expect(log).toContainText("[redacted device detail]");
  await page.getByLabel("Filter serial log").fill("BOOT");
  await expect(log).toContainText("BOOT start");
  await expect(log).not.toContainText("redacted");
  await page.getByRole("button", { name: "Pause capture" }).click();
  await page.evaluate(() => (window as unknown as Window & { __pushSerialMock(text: string): void }).__pushSerialMock("discarded while paused\n"));
  await page.waitForTimeout(30);
  await expect(log).not.toContainText("discarded while paused");
  await page.getByRole("button", { name: "Resume capture" }).click();
  await page.getByLabel("Filter serial log").fill("ERROR");
  await page.evaluate(() => (window as unknown as Window & { __pushSerialMock(text: string): void }).__pushSerialMock("ERROR after resume\n"));
  await expect(log).toContainText("ERROR after resume");
  await page.locator(".serial-console-card").screenshot({ path: "docs/screenshots/device-toolkit-serial-console-mobile.png" });
  const downloadWait = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download sanitized log" }).click();
  const download = await downloadWait;
  const content = await readFile(await download.path()!, "utf8");
  expect(content).toContain("[redacted device detail]");
  expect(content).not.toContain("private network");
  expect(content).not.toContain("discarded while paused");
});

test("mock bookshelf, journal and settings preserve device-shaped state locally", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const requests: string[] = [];
  const webSockets: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  page.on("websocket", (socket) => webSockets.push(socket.url()));
  await page.goto("/#devices");
  await page.locator("#devices").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Load synthetic X4 fixture" }).click();
  await page.getByRole("tab", { name: "Bookshelf" }).click();

  const shelf = page.getByRole("region", { name: "Simulated bookshelf" });
  await expect(shelf.getByText("200 sample books")).toBeVisible();
  await expect(shelf.getByText("Page 1 of 5 · 40 loaded")).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    const panel = document.querySelector('[aria-label="Simulated bookshelf"]');
    document.documentElement.style.scrollBehavior = "auto";
    if (panel) window.scrollTo(0, window.scrollY + panel.getBoundingClientRect().top - 88);
  });
  await page.screenshot({ path: new URL("../docs/screenshots/nooir-bookshelf-mobile.png", import.meta.url).pathname, animations: "disabled" });
  await shelf.getByLabel("Select A Field Note for bulk editing").check();
  await shelf.getByLabel(/Select .* for bulk editing/).nth(1).check();
  const bulk = shelf.locator(".bookshelf-bulk-form");
  await bulk.scrollIntoViewIfNeeded();
  await page.screenshot({ path: new URL("../docs/screenshots/nooir-bookshelf-bulk-mobile.png", import.meta.url).pathname, animations: "disabled" });
  await bulk.getByLabel("Set title").fill("Bulk Updated Title");
  await bulk.getByLabel("Status").selectOption("On Hold");
  await bulk.getByLabel("Favorite").selectOption("yes");
  await bulk.getByLabel("Set tags").fill("batch, reviewed");
  await bulk.getByLabel("Bulk synopsis action").selectOption("set");
  await bulk.getByRole("textbox", { name: "Bulk synopsis" }).fill("Updated in a synthetic bulk edit.");
  await bulk.getByLabel("Bulk review action").selectOption("set");
  await bulk.getByRole("textbox", { name: "Bulk review" }).fill("Synthetic bulk review.");
  await bulk.getByLabel("Bulk start date action").selectOption("set");
  await bulk.getByRole("textbox", { name: "Bulk start date" }).fill("2026-11-20");
  await bulk.getByLabel("Bulk finish date action").selectOption("clear");
  await bulk.getByRole("button", { name: "Apply bulk edit" }).click();
  await expect(shelf.getByRole("status")).toContainText("Updated 2 selected books");
  await shelf.getByRole("button", { name: "Next", exact: true }).click();
  await expect(shelf.getByText("Page 2 of 5 · 40 loaded")).toBeVisible();
  await shelf.getByRole("button", { name: "Previous" }).click();
  await shelf.getByRole("button", { name: /Bulk Updated Title M\. Hart/ }).click();
  let bookEditor = shelf.getByRole("region", { name: "Edit Bulk Updated Title" });
  const bulkDateInputs = shelf.locator(".book-editor-form").nth(1).locator('input[type="date"]');
  await expect(bulkDateInputs.nth(0)).toHaveValue("2026-11-20");
  await expect(bulkDateInputs.nth(1)).toHaveValue("");
  await expect(bookEditor.getByLabel("Synopsis")).toHaveValue("Updated in a synthetic bulk edit.");
  await expect(bookEditor.getByRole("textbox", { name: "Review" })).toHaveValue("Synthetic bulk review.");
  await bookEditor.getByLabel("Title").fill("Updated synthetic title");
  await bookEditor.getByLabel("Author").fill("Local test author");
  await bookEditor.getByRole("button", { name: "Save reader metadata" }).click();
  await expect(shelf.getByRole("status")).toContainText("The book file was not changed");
  bookEditor = shelf.getByRole("region", { name: "Edit Updated synthetic title" });
  await bookEditor.getByLabel("Choose local cover image").setInputFiles({
    name: "synthetic-cover.png", mimeType: "image/png",
    buffer: await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url)),
  });
  await expect(shelf.getByRole("img", { name: "Local cover preview for Updated synthetic title" })).toBeVisible();
  await expect(shelf.getByRole("status")).toContainText("No device or server was contacted");

  const readingForm = shelf.locator(".book-editor-form").nth(1);
  await readingForm.locator("select").first().selectOption("On Hold");
  await readingForm.locator('input[type="number"]').fill("42");
  await readingForm.locator('input[type="date"]').nth(0).fill("2026-12-02");
  await readingForm.locator('input[type="date"]').nth(1).fill("2026-12-04");
  await readingForm.getByRole("button", { name: "Save reading state" }).click();
  await expect(shelf.getByRole("status")).toContainText("Page position and reading history were preserved");
  await expect(shelf.getByText("Position: page 48 of 72")).toBeVisible();

  await shelf.getByLabel("Rating").selectOption("5");
  await shelf.getByLabel("Favorite", { exact: true }).check();
  await shelf.getByLabel("Tags").fill("local, fixture");
  await shelf.getByLabel("Collections").fill("Browser test");
  await shelf.getByRole("textbox", { name: "Review" }).fill("Synthetic local review");
  await shelf.getByRole("button", { name: "Save personal details" }).click();
  await expect(shelf.getByRole("status")).toContainText("this browser only");

  await page.reload();
  await page.locator("#devices").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Load synthetic X4 fixture" }).click();
  await page.getByRole("tab", { name: "Bookshelf" }).click();
  const restoredShelf = page.getByRole("region", { name: "Simulated bookshelf" });
  await restoredShelf.getByLabel("Search simulated bookshelf").fill("Updated synthetic title");
  await restoredShelf.getByRole("button", { name: /Updated synthetic title/ }).click();
  await expect(restoredShelf.getByLabel("Title", { exact: true })).toHaveValue("Updated synthetic title");
  await expect(restoredShelf.locator('input[type="date"]').nth(0)).toHaveValue("2026-12-02");
  await expect(restoredShelf.locator('input[type="date"]').nth(1)).toHaveValue("2026-12-04");
  await expect(restoredShelf.getByLabel("Rating")).toHaveValue("5");
  await expect(restoredShelf.getByLabel("Tags")).toHaveValue("local, fixture");
  await expect(restoredShelf.getByRole("textbox", { name: "Review" })).toHaveValue("Synthetic local review");
  await expect(restoredShelf.getByRole("region", { name: "Local cover preview" }).getByRole("img", { name: "Local cover preview for Updated synthetic title" })).toBeVisible();
  await restoredShelf.getByRole("button", { name: "Remove local cover" }).click();
  await expect(restoredShelf.getByRole("img", { name: "Local cover preview for Updated synthetic title" })).toHaveCount(0);

  await page.getByRole("tab", { name: "Reading Journal" }).click();
  const journal = page.getByRole("region", { name: "Simulated reading journal" });
  await journal.screenshot({ path: new URL("../docs/screenshots/nooir-reading-journal-mobile.png", import.meta.url).pathname, animations: "disabled" });
  await expect(journal.getByText("Reading history")).toBeVisible();
  await journal.getByRole("button", { name: "monthly" }).click();
  const journalDownload = page.waitForEvent("download");
  await journal.getByRole("button", { name: "Export journal JSON" }).click();
  expect((await journalDownload).suggestedFilename()).toBe("nooir-demo-journal.json");

  const noteRow = journal.locator(".journal-note-list li").first();
  await noteRow.getByRole("button", { name: "Edit" }).click();
  await noteRow.getByLabel("Highlight").fill("Edited synthetic highlight");
  await noteRow.getByRole("button", { name: "Save note" }).click();
  await expect(journal.getByRole("status")).toContainText("Updated the local highlight");
  const todo = journal.locator(".journal-todo-list");
  await todo.getByRole("button", { name: "Remove priority for Read the next chapter" }).click();
  await todo.getByRole("button", { name: "Move Read the next chapter down" }).click();
  const firstTodo = todo.locator("li").first();
  await firstTodo.getByRole("button", { name: "Edit" }).click();
  await firstTodo.getByLabel("Edit task").fill("Review the next chapter");
  await firstTodo.getByRole("button", { name: "Save task" }).click();
  await expect(todo).toContainText("Review the next chapter");
  await journal.getByRole("button", { name: "Clear completed" }).click();
  await expect(todo).not.toContainText("Review saved highlights");

  await page.getByRole("tab", { name: "Settings" }).click();
  const settings = page.getByRole("region", { name: "Simulated reader settings" });
  await expect(settings.getByLabel("Font size")).toHaveValue("1");
  await expect(settings.getByLabel("Font family").locator("option").nth(1)).toBeDisabled();
  await expect(settings.getByLabel("Sleep-screen mode").locator("option")).toHaveCount(7);
  await settings.getByLabel("Font size").selectOption("3");
  await settings.getByLabel("Interface theme").selectOption("4");
  await settings.getByRole("button", { name: "Save settings locally" }).click();
  await expect(settings.getByRole("status")).toContainText("locally");
  expect(requests.some((url) => /192\.168\.|\.local\/(api|files)|\/api\/(book|stats|settings)/i.test(url))).toBe(false);
  expect(webSockets.some((url) => /192\.168\.|reader\.local|crosspoint\.local/i.test(url))).toBe(false);
});

test("companion reports local storage failures without applying partial edits", async ({ page }) => {
  await page.addInitScript(() => {
    const faults = { write: false, remove: false };
    Object.defineProperty(window, "__nooirStorageFaults", { value: faults });
    const originalSet = Storage.prototype.setItem, originalRemove = Storage.prototype.removeItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "nooir-reader-companion-demo-v2" && faults.write) throw new DOMException("Synthetic quota failure", "QuotaExceededError");
      originalSet.call(this, key, value);
    };
    Storage.prototype.removeItem = function (key) {
      if (key === "nooir-reader-companion-demo-v2" && faults.remove) throw new DOMException("Synthetic storage failure", "SecurityError");
      originalRemove.call(this, key);
    };
  });
  const setFault = (key: "write" | "remove", enabled: boolean) => page.evaluate(([faultKey, value]) => {
    const faults = (window as unknown as Window & { __nooirStorageFaults: Record<string, boolean> }).__nooirStorageFaults;
    faults[faultKey] = value;
  }, [key, enabled] as const);

  await page.goto("/#devices");
  await page.locator("#devices").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Load synthetic X4 fixture" }).click();
  await page.getByRole("tab", { name: "Bookshelf" }).click();
  const shelf = page.getByRole("region", { name: "Simulated bookshelf" });
  await shelf.getByRole("button", { name: /A Field Note/ }).click();
  const editor = shelf.getByRole("region", { name: "Edit A Field Note" });
  await editor.getByLabel("Title", { exact: true }).fill("Persisted before storage fault");
  await editor.getByRole("button", { name: "Save reader metadata" }).click();
  await expect(shelf.getByRole("status")).toContainText("book file was not changed");

  await setFault("write", true);
  await page.getByRole("tab", { name: "Reading Journal" }).click();
  const journal = page.getByRole("region", { name: "Simulated reading journal" });
  const note = journal.locator(".journal-note-list li").first();
  await note.getByRole("button", { name: "Edit" }).click();
  await note.getByLabel("Highlight").fill("Unsaved synthetic edit");
  await note.getByRole("button", { name: "Save note" }).click();
  await expect(journal.getByRole("status")).toContainText("could not save this mock reader data locally");
  await note.getByRole("button", { name: "Cancel" }).click();
  await expect(note).toContainText("The afternoon stayed open like a page.");

  await page.getByRole("tab", { name: "Settings" }).click();
  const settings = page.getByRole("region", { name: "Simulated reader settings" });
  await settings.getByLabel("Font size").selectOption("3");
  await settings.getByRole("button", { name: "Save settings locally" }).click();
  await expect(settings.getByRole("status")).toContainText("could not save this mock reader data locally");
  await setFault("remove", true);
  page.once("dialog", (dialog) => dialog.accept());
  await settings.getByRole("button", { name: /Clear local demo data/ }).click();
  await expect(settings.getByRole("status")).toContainText("could not clear this mock reader data locally");

  await page.reload();
  await page.locator("#devices").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Load synthetic X4 fixture" }).click();
  await page.getByRole("tab", { name: "Bookshelf" }).click();
  const restored = page.getByRole("region", { name: "Simulated bookshelf" });
  await restored.getByLabel("Search simulated bookshelf").fill("Persisted before storage fault");
  await expect(restored.getByRole("button", { name: /Persisted before storage fault/ })).toBeVisible();
});

test("invalid saved demo state is reported and not overwritten by simulated edits", async ({ page }) => {
  const damaged = JSON.stringify({ version: 3, books: [{ path: "/Books/broken.epub", title: "Broken" }], days: [], clips: [], todos: [], settings: {} });
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), { key: "nooir-reader-companion-demo-v2", value: damaged });
  await page.goto("/#devices");
  await page.locator("#devices").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Load synthetic X4 fixture" }).click();
  await page.getByRole("tab", { name: "Bookshelf" }).click();
  const shelf = page.getByRole("region", { name: "Simulated bookshelf" });
  await expect(shelf.getByRole("alert")).toContainText("edits are paused to preserve the saved bytes");
  await shelf.getByRole("button", { name: /A Field Note/ }).click();
  const editor = shelf.getByRole("region", { name: "Edit A Field Note" });
  await editor.getByLabel("Title").fill("Do not overwrite recovery source");
  await editor.getByRole("button", { name: "Save reader metadata" }).click();
  await expect(shelf.getByRole("status")).toContainText("paused to preserve it");
  expect(await page.evaluate(() => localStorage.getItem("nooir-reader-companion-demo-v2"))).toBe(damaged);
  await page.getByRole("tab", { name: "Settings" }).click();
  const settings = page.getByRole("region", { name: "Simulated reader settings" });
  const recoveryDownload = page.waitForEvent("download");
  await settings.getByRole("button", { name: "Download unreadable local data" }).click();
  const downloaded = await recoveryDownload;
  expect(downloaded.suggestedFilename()).toBe("nooir-local-state-recovery.json");
  expect(await readFile(await downloaded.path(), "utf8")).toBe(damaged);
  expect(await page.evaluate(() => localStorage.getItem("nooir-reader-companion-demo-v2"))).toBe(damaged);
});

test("Nooir Tools can enqueue converted output in the shared metadata-only transfer simulation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await openTools(page);
  const handoff = page.getByLabel("Add output to simulated reader queue");
  await expect(handoff).not.toBeChecked();
  await handoff.check();
  await page.locator("#converter-files").setInputFiles({
    name: "synthetic-page.png", mimeType: "image/png",
    buffer: await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url)),
  });
  await page.getByRole("button", { name: /Convert (?:1 queued item|next item)/ }).click();
  await expect(page.getByRole("status").filter({ hasText: "Converted file is ready" })).toBeVisible({ timeout: 15_000 });
  const downloadWait = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save converted file" }).click();
  expect((await downloadWait).suggestedFilename()).toBe("synthetic-page.xtch");
  await page.getByRole("tab", { name: /Activity Queue/ }).click();
  await expect(page.locator(".activity-list li small")).toContainText("metadata-only reader simulation");
  const transfers = page.getByRole("region", { name: "Simulated transfer queue" });
  await expect(transfers).toContainText("synthetic-page.xtch");
  await expect(transfers).toContainText("SHA-256 hashes computed for 1 bounded chunks");
  const screenshotDirectory = new URL("../docs/screenshots/", import.meta.url);
  await mkdir(screenshotDirectory, { recursive: true });
  await transfers.screenshot({ path: new URL("nooir-mobile-converter-transfer-queue.png", screenshotDirectory).pathname, animations: "disabled" });
  await transfers.getByRole("button", { name: "Start" }).click();
  await transfers.getByRole("button", { name: "Cancel" }).click();
  await expect(transfers).toContainText("Cancelled");
  await transfers.getByRole("button", { name: "Retry" }).click();
  await transfers.getByRole("button", { name: "Start" }).click();
  await expect(transfers).toContainText("Complete", { timeout: 5_000 });
  await expect(transfers).toContainText("No file bytes were transmitted");
  expect(requests.some((url) => /192\.168\.|\.local\/(api|files)|\/api\/upload/i.test(url))).toBe(false);
});

test("converts a local CBZ in the worker and inspects the finished XTC bytes", async ({ page }) => {
  await openTools(page);
  const png = new Uint8Array(await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url)));
  const cbz = zipSync({ "001.png": png, "002.png": png });
  await page.locator("#converter-files").setInputFiles({
    name: "synthetic.cbz", mimeType: "application/vnd.comicbook+zip", buffer: Buffer.from(cbz),
  });
  await expect(page.getByRole("button", { name: "Convert 1 queued item" })).toBeEnabled();
  const downloadWait = page.waitForEvent("download", { timeout: 15_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  let download;
  try {
    download = await downloadWait;
  } catch {
    await page.getByRole("tab", { name: /Activity Queue/ }).click();
    const message = await page.locator(".activity-list li small").textContent();
    throw new Error("Conversion failed without a download: " + message);
  }
  expect(download.suggestedFilename()).toBe("synthetic.xtch");
  await expect(page.getByRole("heading", { name: "Source and converted preview" })).toBeVisible();
  await expect(page.getByRole("img", { name: /Original source page/ })).toBeVisible();
  await expect(page.locator("canvas[aria-label='Converted e-ink page']")).toBeVisible();
  const path = await download.path();
  expect(path).toBeTruthy();
  const bytes = new Uint8Array(await readFile(path!));
  const inspectTab = page.getByRole("tab", { name: "Inspect XTC / XTCH" });
  await inspectTab.click();
  await page.locator('section[aria-label="Inspect XTC / XTCH output"] input[type="file"]').setInputFiles(path!);
  await expect(page.getByText(/XTCH · 2 pages · 480 × 800px/)).toBeVisible({ timeout: 10_000 });
  await expect(page.locator("canvas[aria-label='Page 1']")).toBeVisible();
  expect(new TextDecoder().decode(bytes.subarray(0, 4))).toBe("XTCH");
});

test("matches the device output matrix and preserves Hub settings defaults", async ({ page }) => {
  await openTools(page);
  const device = page.getByLabel("Device profile");
  const format = page.getByLabel("Output format");
  const expectedFormats: Record<string, string[]> = {
    x3: ["XTC", "XTCH", "EPUB2", "EPUB3", "CBZ", "COMPRESS"],
    x4: ["XTC", "XTCH", "EPUB2", "EPUB3", "CBZ", "COMPRESS"],
    x4pro: ["XTC", "XTCH", "EPUB2", "EPUB3", "CBZ", "COMPRESS"],
    x4classic: ["EPUB2", "EPUB3", "COMPRESS"],
    picco: ["EPUB2", "EPUB3", "COMPRESS"],
  };
  expect(await format.inputValue()).toBe("XTCH");
  for (const [profile, values] of Object.entries(expectedFormats)) {
    await device.selectOption(profile);
    expect(await page.locator("#converter-format option").evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value)), profile).toEqual(values);
    expect(values).toContain(await format.inputValue());
  }
  expect(await format.inputValue()).toBe("EPUB3");

  const renderer = page.getByLabel("Rendering style · Nooir Hub");
  const dither = page.locator(".tool-control-grid").getByLabel(/Legacy dithering/);
  expect(await renderer.inputValue()).toBe("LEGACY");
  await expect(dither).toBeChecked();
  await renderer.selectOption("ATKINSON");
  await expect(page.locator(".desktop-render-control .render-parity-note")).toBeVisible();
  await expect(page.getByLabel("Rendering style · Nooir Hub").locator("option:checked")).toContainText("prototype");
  await expect(dither).toBeDisabled();
  await page.reload();
  // BookTools is lazy-loaded when its section enters the viewport.
  await page.locator("#tools").scrollIntoViewIfNeeded();
  await expect(page.getByRole("tab", { name: "Universal Book Converter" })).toBeVisible();
  expect(await page.getByLabel("Rendering style · Nooir Hub").inputValue()).toBe("ATKINSON");
  await page.getByLabel("Rendering style · Nooir Hub").selectOption("LEGACY");
  await expect(page.locator(".render-parity-note")).toHaveCount(0);
  const legacyDither = page.locator(".tool-control-grid").getByLabel(/Legacy dithering/);
  await legacyDither.uncheck();
  await page.reload();
  await page.locator("#tools").scrollIntoViewIfNeeded();
  await expect(page.getByRole("tab", { name: "Universal Book Converter" })).toBeVisible();
  await expect(page.locator(".tool-control-grid").getByLabel(/Legacy dithering/)).not.toBeChecked();

  const settings = page.locator("details.tool-settings").last();
  await settings.locator("summary").click();
  const selects = await settings.locator("select").evaluateAll((items) => items.map((item) => (item as HTMLSelectElement).value));
  expect(selects).toEqual(["OFF", "RTL", "AUTO", "AUTO_FIT", "0", "8", "auto", "AUTO_FIT", "50", "1", "clockwise"]);
  const checks = settings.locator('input[type="checkbox"]');
  expect(await checks.evaluateAll((items) => items.map((item) => (item as HTMLInputElement).checked))).toEqual([
    false, true, true, false, true, true, false, false,
  ]);
  await expect(settings.locator("select, input[type=checkbox]")).toHaveCount(19);
  await expect(settings.locator("select:disabled, input[type=checkbox]:disabled")).toHaveCount(13);
});

test("exports synthetic image inputs in each selectable Hub output format", async ({ page }) => {
  await openTools(page);
  const png = new Uint8Array(await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url)));
  const outputs = ["XTC", "XTCH", "EPUB2", "EPUB3", "CBZ"] as const;
  for (const selectedFormat of outputs) {
    await page.getByLabel("Output format").selectOption(selectedFormat);
    await page.locator("#converter-files").setInputFiles({
      name: `synthetic-${selectedFormat}.png`, mimeType: "image/png", buffer: Buffer.from(png),
    });
    const downloadWait = page.waitForEvent("download", { timeout: 15_000 });
    await page.getByRole("button", { name: "Convert 1 queued item" }).click();
    const download = await downloadWait;
    const extension = selectedFormat.startsWith("EPUB") ? "epub" : selectedFormat.toLowerCase();
    expect(download.suggestedFilename()).toBe(`synthetic-${selectedFormat}.${extension}`);
    const path = await download.path();
    const bytes = new Uint8Array(await readFile(path!));
    if (selectedFormat === "XTC" || selectedFormat === "XTCH") {
      expect(inspectXtcBook(bytes, 2)).toMatchObject({ format: selectedFormat, pageCount: 1, width: 480, height: 800 });
    } else {
      const archive = unzipSync(bytes);
      if (selectedFormat === "CBZ") {
        expect(Object.keys(archive)).toEqual(["pages/p00001.png", "ComicInfo.xml", "nooir-metadata.json"]);
        const page = archive["pages/p00001.png"]!;
        const pageView = new DataView(page.buffer, page.byteOffset, page.byteLength);
        expect([pageView.getUint32(16), pageView.getUint32(20)]).toEqual([480, 800]);
        expect(new TextDecoder().decode(archive["ComicInfo.xml"])).toContain("<Page Image=\"0\" Bookmark=\"synthetic-CBZ\"/>");
        expect(new TextDecoder().decode(archive["nooir-metadata.json"])).toContain('"title":"synthetic-CBZ"');
      } else {
        expect(new TextDecoder().decode(archive.mimetype)).toBe("application/epub+zip");
        expect(new TextDecoder().decode(archive["META-INF/container.xml"])).toContain('full-path="OEBPS/package.opf"');
        expect(new TextDecoder().decode(archive["OEBPS/package.opf"])).toContain(`version=\"${selectedFormat === "EPUB2" ? "2.0" : "3.0"}\"`);
        expect(new TextDecoder().decode(archive["OEBPS/text/p00001.xhtml"])).toContain("../images/p00001.png");
        expect(archive["OEBPS/images/p00001.png"]).toBeTruthy();
        expect(Boolean(archive["OEBPS/toc.ncx"])).toBe(selectedFormat === "EPUB2");
        expect(Boolean(archive["OEBPS/nav.xhtml"])).toBe(selectedFormat === "EPUB3");
      }
    }
  }
});

test("renders a synthetic local PDF to XTC and inspects the downloaded pages", async ({ page }) => {
  const pdfRequests: string[] = [];
  page.on("request", (request) => {
    if (/pdfjs-dist|pdf\.worker|pdfProcessor/i.test(request.url())) pdfRequests.push(request.url());
  });
  await openTools(page);
  await page.locator("#tools").scrollIntoViewIfNeeded();
  await expect(page.getByRole("tab", { name: "Universal Book Converter" })).toBeVisible();
  await page.getByLabel("Output format").selectOption("XTC");
  const pdf = makeBlankPdf(2, { title: "Fixture PDF Title", author: "Fixture PDF Author" });
  await page.locator("#converter-files").setInputFiles({ name: "pdf-info.pdf", mimeType: "application/pdf", buffer: Buffer.from(pdf) });
  const downloadWait = page.waitForEvent("download", { timeout: 30_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  let download;
  try { download = await downloadWait; }
  catch {
    await page.getByRole("tab", { name: /Activity Queue/ }).click();
    throw new Error("PDF conversion failed: " + await page.locator(".activity-list li small").textContent());
  }
  expect(download.suggestedFilename()).toBe("Fixture PDF Title.xtc");
  const pdfBook = inspectXtcBook(new Uint8Array(await readFile((await download.path())!)));
  expect(pdfBook).toMatchObject({
    title: "Fixture PDF Title", author: "Fixture PDF Author", direction: "LTR", coverPage: 0,
    chapters: [{ name: "PDF", firstPage: 0, lastPage: 1 }],
  });
  await expect(page.getByRole("img", { name: /Original source page/ })).toBeVisible();
  const path = await download.path();
  await page.getByRole("tab", { name: "Inspect XTC / XTCH" }).click();
  await page.locator('section[aria-label="Inspect XTC / XTCH output"] input[type="file"]').setInputFiles(path!);
  await expect(page.getByText(/XTC · 2 pages · 480 × 800px/)).toBeVisible({ timeout: 15_000 });
  expect(pdfRequests.length).toBeGreaterThan(0);
});

test("renders a synthetic local PDF to the Hub EPUB 3 writer", async ({ page }) => {
  await openTools(page);
  await page.locator("#tools").scrollIntoViewIfNeeded();
  await page.getByLabel("Output format").selectOption("EPUB3");
  const pdf = makeBlankPdf(2, { title: "Fixture PDF Title", author: "Fixture PDF Author" });
  await page.locator("#converter-files").setInputFiles({ name: "pdf-info.pdf", mimeType: "application/pdf", buffer: Buffer.from(pdf) });
  const downloadWait = page.waitForEvent("download", { timeout: 30_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await downloadWait;
  expect(download.suggestedFilename()).toBe("Fixture PDF Title.epub");
  const bytes = new Uint8Array(await readFile((await download.path())!));
  const localHeader = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  expect(localHeader.getUint16(8, true)).toBe(0);
  const archive = unzipSync(bytes);
  expect(Object.keys(archive)).toEqual([
    "mimetype", "META-INF/container.xml", "OEBPS/images/p00001.png", "OEBPS/text/p00001.xhtml",
    "OEBPS/images/p00002.png", "OEBPS/text/p00002.xhtml", "OEBPS/package.opf", "OEBPS/nav.xhtml",
    "META-INF/nooir-metadata.json",
  ]);
  expect(new TextDecoder().decode(archive["OEBPS/package.opf"])).toContain("<dc:title>Fixture PDF Title</dc:title>");
  expect(new TextDecoder().decode(archive["OEBPS/package.opf"])).toContain("<dc:creator>Fixture PDF Author</dc:creator>");
  for (const number of [1, 2]) {
    const png = archive[`OEBPS/images/p${String(number).padStart(5, "0")}.png`]!;
    const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
    expect([view.getUint32(16), view.getUint32(20)]).toEqual([480, 800]);
    expect(new TextDecoder().decode(archive[`OEBPS/text/p${String(number).padStart(5, "0")}.xhtml`]))
      .toContain(`../images/p${String(number).padStart(5, "0")}.png`);
  }
});

test("exports text-only PDFs as a true reflowable EPUB while preserving source text order", async ({ page }) => {
  await openTools(page);
  await page.getByLabel("Output format").selectOption("EPUB3");
  await page.locator("#converter-files").setInputFiles({ name: "text-only.pdf", mimeType: "application/pdf", buffer: makeTextOnlyPdf() });
  await page.getByRole("checkbox", { name: "Reflow extractable PDF text" }).check();
  const downloadWait = page.waitForEvent("download", { timeout: 30_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await downloadWait;
  expect(download.suggestedFilename()).toBe("Synthetic text PDF.epub");
  const bytes = new Uint8Array(await readFile((await download.path())!));
  const localHeader = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  expect(localHeader.getUint16(8, true)).toBe(0);
  const archive = unzipSync(bytes);
  expect(Object.keys(archive)).toEqual([
    "mimetype", "META-INF/container.xml", "OEBPS/text/s00001.xhtml", "OEBPS/nav.xhtml", "OEBPS/package.opf",
  ]);
  const body = new TextDecoder().decode(archive["OEBPS/text/s00001.xhtml"]);
  expect(body.indexOf("First reflow paragraph.")).toBeLessThan(body.indexOf("Second reflow paragraph."));
  expect(body).toContain("First reflow paragraph.");
  expect(body).toContain("Second reflow paragraph.");
});

test("PDF text reflow preserves short illustrated pages as images", async ({ page }) => {
  await openTools(page);
  await page.getByLabel("Output format").selectOption("EPUB3");
  await page.locator("#converter-files").setInputFiles({ name: "synthetic-pages.pdf", mimeType: "application/pdf", buffer: readFileSync(new URL("../tests/fixtures/synthetic-pages.pdf", import.meta.url)) });
  await expect(page.locator(".pdf-reflow-choice .field-hint")).toContainText(/visible annotations without appearances stop safely/i);
  await page.getByRole("checkbox", { name: "Reflow extractable PDF text" }).check();
  const downloadWait = page.waitForEvent("download", { timeout: 30_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await downloadWait;
  const archive = unzipSync(new Uint8Array(await readFile((await download.path())!)));
  const jpeg = archive["OEBPS/images/img00001.jpg"]!;
  expect(jpeg.slice(0, 2)).toEqual(new Uint8Array([0xff, 0xd8]));
  expect(jpeg.byteLength).toBeGreaterThan(100);
  const dimensions = (() => {
    for (let offset = 2; offset + 9 < jpeg.length;) {
      while (offset < jpeg.length && jpeg[offset] !== 0xff) offset++;
      if (offset + 9 >= jpeg.length) break;
      const marker = jpeg[offset + 1]!;
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) { offset += 2; continue; }
      const length = (jpeg[offset + 2]! << 8) | jpeg[offset + 3]!;
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
        return { height: (jpeg[offset + 5]! << 8) | jpeg[offset + 6]!, width: (jpeg[offset + 7]! << 8) | jpeg[offset + 8]! };
      }
      offset += Math.max(2, length + 2);
    }
    return null;
  })();
  expect(dimensions).toEqual({ width: 360, height: 480 });
  expect(archive["OEBPS/images/img00002.jpg"]?.slice(0, 2)).toEqual(new Uint8Array([0xff, 0xd8]));
  expect(new TextDecoder().decode(archive["OEBPS/text/s00001.xhtml"])).toContain("../images/img00001.jpg");
  expect(new TextDecoder().decode(archive["OEBPS/text/s00002.xhtml"])).toContain("PDF page 2 (image content)");
  expect(new TextDecoder().decode(archive["OEBPS/nav.xhtml"])).toContain("PDF page 1");
});

for (const format of ["EPUB2", "EPUB3"] as const) {
  test(`PDF mixed text and artwork retain four-page order in ${format}`, async ({ page }) => {
    await openTools(page);
    await page.getByLabel("Output format").selectOption(format);
    await page.locator("#converter-files").setInputFiles({ name: "mixed-content.pdf", mimeType: "application/pdf", buffer: makeMixedPdf() });
    await page.getByRole("checkbox", { name: "Reflow extractable PDF text" }).check();
    const downloadWait = page.waitForEvent("download", { timeout: 30_000 });
    await page.getByRole("button", { name: "Convert 1 queued item" }).click();
    const download = await downloadWait;
    const archive = unzipSync(new Uint8Array(await readFile((await download.path())!)));
    const sections = [1, 2, 3, 4].map((number) => new TextDecoder().decode(archive[`OEBPS/text/s${String(number).padStart(5, "0")}.xhtml`]));
    expect(sections[0]).toContain("First selectable text page");
    expect(sections[1]).toContain("../images/img00001.jpg");
    expect(sections[1]).toContain("PDF page 2 (image content)");
    expect(sections[2]).toContain("Second selectable text page");
    expect(sections[3]).toContain("../images/img00002.jpg");
    expect(sections[3]).toContain("PDF page 4 (image content)");
    const packageDocument = new TextDecoder().decode(archive["OEBPS/package.opf"]);
    expect(packageDocument).toContain('<itemref idref="s1"/><itemref idref="s2"/><itemref idref="s3"/><itemref idref="s4"/>');
    expect(Object.keys(archive).filter((name) => name.startsWith("OEBPS/images/")).sort()).toEqual([
      "OEBPS/images/img00001.jpg", "OEBPS/images/img00002.jpg",
    ]);
    const navigation = new TextDecoder().decode(archive[format === "EPUB3" ? "OEBPS/nav.xhtml" : "OEBPS/toc.ncx"]);
    let previous = -1;
    for (const number of [1, 2, 3, 4]) {
      const index = navigation.indexOf(`PDF page ${number}`);
      expect(index).toBeGreaterThan(previous);
      previous = index;
    }
    const xmlMembers = Object.entries(archive)
      .filter(([name]) => /\.(?:xml|xhtml|opf|ncx)$/i.test(name))
      .map(([name, bytes]) => ({ name, text: new TextDecoder().decode(bytes) }));
    const malformed = await page.evaluate((members) => members.filter(({ text }) => {
      const parsed = new DOMParser().parseFromString(text, "application/xml");
      return parsed.getElementsByTagName("parsererror").length > 0;
    }).map(({ name }) => name), xmlMembers);
    expect(malformed).toEqual([]);
  });
}

for (const format of ["EPUB2", "EPUB3"] as const) {
  test(`PDF mixed text and embedded image remain reflowable in ${format}`, async ({ page }) => {
    await openTools(page);
    await page.getByLabel("Output format").selectOption(format);
    await page.locator("#converter-files").setInputFiles({
      name: "text-image-text.pdf", mimeType: "application/pdf", buffer: makeTextImageTextPdf(),
    });
    await page.getByRole("checkbox", { name: "Reflow extractable PDF text" }).check();
    const downloadWait = page.waitForEvent("download", { timeout: 30_000 });
    await page.getByRole("button", { name: "Convert 1 queued item" }).click();
    const download = await downloadWait;
    const archive = unzipSync(new Uint8Array(await readFile((await download.path())!)));
    const xhtml = new TextDecoder().decode(archive["OEBPS/text/s00001.xhtml"]);
    const first = xhtml.indexOf("First text block before a placed illustration");
    const figure = xhtml.indexOf("Illustration on PDF page 1");
    const second = xhtml.indexOf("Second text block after the placed illustration");
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(figure);
    expect(figure).toBeLessThan(second);
    expect(Object.keys(archive).filter((name) => name.startsWith("OEBPS/images/")).length).toBe(1);
    const image = Buffer.from(archive["OEBPS/images/img00001.jpg"]!).toString("base64");
    const colors = await page.evaluate(async (base64) => {
      const image = new Image();
      image.src = `data:image/jpeg;base64,${base64}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d")!; context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let red = 0, green = 0;
      for (let offset = 0; offset < pixels.length; offset += 4) {
        if (pixels[offset]! > 120 && pixels[offset + 1]! < 120) red++;
        if (pixels[offset + 1]! > 120 && pixels[offset]! < 120) green++;
      }
      return { red, green };
    }, image);
    expect(colors.red).toBeGreaterThan(100);
    expect(colors.green).toBeGreaterThan(100);
    expect(xhtml).not.toContain("PDF page 1 (image content)");
  });
}

test("PDF reflow preserves the position and member order of multiple embedded images", async ({ page }) => {
  await openTools(page);
  await page.getByLabel("Output format").selectOption("EPUB3");
  await page.locator("#converter-files").setInputFiles({
    name: "two-placed-images.pdf", mimeType: "application/pdf", buffer: makeTextImageTextPdf({ secondImage: true }),
  });
  await page.getByRole("checkbox", { name: "Reflow extractable PDF text" }).check();
  const downloadWait = page.waitForEvent("download", { timeout: 30_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await downloadWait;
  const archive = unzipSync(new Uint8Array(await readFile((await download.path())!)));
  const xhtml = new TextDecoder().decode(archive["OEBPS/text/s00001.xhtml"]);
  const firstText = xhtml.indexOf("First text block before a placed illustration");
  const firstFigure = xhtml.indexOf("Illustration on PDF page 1");
  const secondFigure = xhtml.indexOf("Illustration on PDF page 1", firstFigure + 1);
  const lastText = xhtml.indexOf("Second text block after the placed illustration");
  expect(firstText).toBeLessThan(firstFigure);
  expect(firstFigure).toBeLessThan(secondFigure);
  expect(secondFigure).toBeLessThan(lastText);
  const imageNames = Object.keys(archive).filter((name) => name.startsWith("OEBPS/images/")).sort();
  expect(imageNames).toEqual(["OEBPS/images/img00001.jpg", "OEBPS/images/img00002.jpg"]);
  const secondImage = Buffer.from(archive[imageNames[1]!]!).toString("base64");
  const bluePixels = await page.evaluate(async (base64) => {
    const image = new Image(); image.src = `data:image/jpeg;base64,${base64}`; await image.decode();
    const canvas = document.createElement("canvas"); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d")!; context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let blue = 0;
    for (let offset = 0; offset < pixels.length; offset += 4) if (pixels[offset + 2]! > 140 && pixels[offset + 2]! > pixels[offset]! * 1.8) blue++;
    return blue;
  }, secondImage);
  expect(bluePixels).toBeGreaterThan(100);
});

test("PDF reflow preserves pages exceeding Hub's 30-image cap with raster fallback", async ({ page }) => {
  await openTools(page);
  await page.getByLabel("Output format").selectOption("EPUB3");
  await page.locator("#converter-files").setInputFiles({
    name: "thirty-one-images.pdf", mimeType: "application/pdf", buffer: makeTextImageTextPdf({ imageCopies: 31 }),
  });
  await page.getByRole("checkbox", { name: "Reflow extractable PDF text" }).check();
  const downloadWait = page.waitForEvent("download", { timeout: 30_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await downloadWait;
  const archive = unzipSync(new Uint8Array(await readFile((await download.path())!)));
  const xhtml = new TextDecoder().decode(archive["OEBPS/text/s00001.xhtml"]);
  expect(xhtml).toContain("PDF page 1 (image content)");
  expect(xhtml).not.toContain("Illustration on PDF page 1");
  expect(Object.keys(archive).filter((name) => name.startsWith("OEBPS/images/")).length).toBe(1);
});

test("PDF reflow uses Hub's strict greater-than cover-image threshold", async ({ page }) => {
  await openTools(page);
  await page.getByLabel("Output format").selectOption("EPUB3");
  for (const item of [{ size: "boundary" as const, fallback: false }, { size: "over" as const, fallback: true }]) {
    await page.locator("#converter-files").setInputFiles({
      name: `cover-${item.size}.pdf`, mimeType: "application/pdf", buffer: makeTextImageTextPdf({ coverPlacement: item.size }),
    });
    await page.getByRole("checkbox", { name: "Reflow extractable PDF text" }).check();
    const downloadWait = page.waitForEvent("download", { timeout: 30_000 });
    await page.getByRole("button", { name: "Convert 1 queued item" }).click();
    const download = await downloadWait;
    const archive = unzipSync(new Uint8Array(await readFile((await download.path())!)));
    const xhtml = new TextDecoder().decode(archive["OEBPS/text/s00001.xhtml"]);
    expect(xhtml.includes("PDF page 1 (image content)")).toBe(item.fallback);
    await page.reload();
    await openTools(page);
    await page.getByLabel("Output format").selectOption("EPUB3");
  }
});

test("PDF reflow rasterizes embedded images with unsupported clipping context", async ({ page }) => {
  await openTools(page);
  await page.getByLabel("Output format").selectOption("EPUB3");
  await page.locator("#converter-files").setInputFiles({
    name: "clipped-image.pdf", mimeType: "application/pdf", buffer: makeTextImageTextPdf({ clipImage: true }),
  });
  await page.getByRole("checkbox", { name: "Reflow extractable PDF text" }).check();
  const downloadWait = page.waitForEvent("download", { timeout: 30_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await downloadWait;
  const archive = unzipSync(new Uint8Array(await readFile((await download.path())!)));
  const xhtml = new TextDecoder().decode(archive["OEBPS/text/s00001.xhtml"]);
  expect(xhtml).toContain("PDF page 1 (image content)");
  expect(xhtml).not.toContain("Illustration on PDF page 1");
  expect(Object.keys(archive).filter((name) => name.startsWith("OEBPS/images/")).length).toBe(1);
});

test("PDF vector-page fallback matches the Hub 12-mark threshold", async ({ page }) => {
  const cases: Array<{ rectangles: number; mixedPathOperators?: boolean; expectImage: boolean }> = [
    { rectangles: 5, expectImage: false }, // 10 Hub marks: text remains reflowable.
    { rectangles: 6, expectImage: true },  // 12 Hub marks: preserve the original page.
    { rectangles: 11, mixedPathOperators: true, expectImage: false }, // m/l/c/v/y/S/f are counted individually.
    { rectangles: 12, mixedPathOperators: true, expectImage: true },
  ];
  for (const item of cases) {
    await openTools(page);
    await page.getByLabel("Output format").selectOption("EPUB3");
    await page.locator("#converter-files").setInputFiles({
      name: `vector-${item.rectangles}.pdf`, mimeType: "application/pdf", buffer: makeVectorThresholdPdf(item.rectangles, item.mixedPathOperators),
    });
    await page.getByRole("checkbox", { name: "Reflow extractable PDF text" }).check();
    const downloadWait = page.waitForEvent("download", { timeout: 30_000 });
    await page.getByRole("button", { name: "Convert 1 queued item" }).click();
    const download = await downloadWait;
    const archive = unzipSync(new Uint8Array(await readFile((await download.path())!)));
    const xhtml = new TextDecoder().decode(archive["OEBPS/text/s00001.xhtml"]);
    expect(xhtml.includes("PDF page 1 (image content)")).toBe(item.expectImage);
    expect(Object.keys(archive).some((name) => name.startsWith("OEBPS/images/"))).toBe(item.expectImage);
    await page.reload();
  }
});

test("PDF text reflow orders rotated-page lines by their visible viewport coordinates", async ({ page }) => {
  await openTools(page);
  await page.getByLabel("Output format").selectOption("EPUB3");
  await page.locator("#converter-files").setInputFiles({
    name: "rotated-lines.pdf", mimeType: "application/pdf", buffer: makeRotatedReflowPdf(),
  });
  await page.getByRole("checkbox", { name: "Reflow extractable PDF text" }).check();
  const downloadWait = page.waitForEvent("download", { timeout: 30_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await downloadWait;
  const archive = unzipSync(new Uint8Array(await readFile((await download.path())!)));
  const xhtml = new TextDecoder().decode(archive["OEBPS/text/s00001.xhtml"]);
  expect(xhtml.indexOf("First visual rotated line")).toBeLessThan(xhtml.indexOf("Second visual rotated line"));
  expect(Object.keys(archive).some((name) => name.startsWith("OEBPS/images/"))).toBe(false);
});

test("PDF text reflow fails safely when a visible annotation has no renderable appearance", async ({ page }) => {
  await openTools(page);
  await page.getByLabel("Output format").selectOption("EPUB3");
  await page.locator("#converter-files").setInputFiles({
    name: "annotated.pdf", mimeType: "application/pdf", buffer: makeUnrenderableAnnotationPdf(),
  });
  await page.getByRole("checkbox", { name: "Reflow extractable PDF text" }).check();
  const downloads: string[] = [];
  page.on("download", (download) => downloads.push(download.suggestedFilename()));
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  await page.getByRole("tab", { name: /Activity Queue/ }).click();
  await expect(page.locator(".activity-list li")).toContainText(/visible annotation without a renderable appearance/i, { timeout: 15_000 });
  expect(downloads).toEqual([]);
});

test("PDF text reflow rasterizes visible annotations with embedded appearances", async ({ page }) => {
  await openTools(page);
  await page.getByLabel("Output format").selectOption("EPUB3");
  await page.locator("#converter-files").setInputFiles({
    name: "annotated-appearance.pdf", mimeType: "application/pdf", buffer: makeRenderableAnnotationPdf(),
  });
  await page.getByRole("checkbox", { name: "Reflow extractable PDF text" }).check();
  const downloadWait = page.waitForEvent("download", { timeout: 30_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await downloadWait;
  const archive = unzipSync(new Uint8Array(await readFile((await download.path())!)));
  const xhtml = new TextDecoder().decode(archive["OEBPS/text/s00001.xhtml"]);
  expect(xhtml).toContain("PDF page 1 (image content)");
  const image = Buffer.from(archive["OEBPS/images/img00001.jpg"]!).toString("base64");
  const redPixels = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/jpeg;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let count = 0;
    for (let offset = 0; offset < pixels.length; offset += 4) {
      if (pixels[offset]! > 120 && pixels[offset + 1]! < 150 && pixels[offset + 2]! < 150) count++;
    }
    return count;
  }, image);
  expect(redPixels).toBeGreaterThan(100);
});

test("PDF to CBZ retains visible annotation appearances in grayscale page pixels", async ({ page }) => {
  await openTools(page);
  await page.getByLabel("Output format").selectOption("CBZ");
  await page.locator("#converter-files").setInputFiles({
    name: "annotated.pdf", mimeType: "application/pdf", buffer: makeRenderableAnnotationPdf(),
  });
  const downloadWait = page.waitForEvent("download", { timeout: 30_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await downloadWait;
  const archive = unzipSync(new Uint8Array(await readFile((await download.path())!)));
  const pageImage = Buffer.from(archive["pages/p00001.png"]!).toString("base64");
  const redPixels = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let count = 0;
    for (let y = Math.floor(canvas.height * 0.37); y < Math.floor(canvas.height * 0.59); y++) {
      for (let x = Math.floor(canvas.width * 0.18); x < Math.floor(canvas.width * 0.64); x++) {
        const offset = (y * canvas.width + x) * 4;
        if (pixels[offset]! < 100 && pixels[offset + 1]! < 100 && pixels[offset + 2]! < 100) count++;
      }
    }
    return count;
  }, pageImage);
  expect(redPixels).toBeGreaterThan(100);
});

test("PDF image conversion with an unrenderable annotation stops without output", async ({ page }) => {
  await openTools(page);
  await page.getByLabel("Output format").selectOption("CBZ");
  await page.locator("#converter-files").setInputFiles({
    name: "annotated.pdf", mimeType: "application/pdf", buffer: makeUnrenderableAnnotationPdf(),
  });
  const downloads: string[] = [];
  page.on("download", (download) => downloads.push(download.suggestedFilename()));
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  await page.getByRole("tab", { name: /Activity Queue/ }).click();
  await expect(page.locator(".activity-list li")).toContainText(/visible annotation without a renderable appearance/i, { timeout: 15_000 });
  expect(downloads).toEqual([]);
});

test("renders a synthetic local PDF to the Hub CBZ writer", async ({ page }) => {
  await openTools(page);
  await page.locator("#tools").scrollIntoViewIfNeeded();
  await page.getByLabel("Output format").selectOption("CBZ");
  const pdf = new Uint8Array(await readFile(new URL("../tests/fixtures/synthetic-pages.pdf", import.meta.url)));
  await page.locator("#converter-files").setInputFiles({ name: "synthetic-pages.pdf", mimeType: "application/pdf", buffer: Buffer.from(pdf) });
  const downloadWait = page.waitForEvent("download", { timeout: 30_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await downloadWait;
  expect(download.suggestedFilename()).toBe("synthetic-pages.cbz");
  const archive = unzipSync(new Uint8Array(await readFile((await download.path())!)));
  expect(Object.keys(archive)).toEqual(["pages/p00001.png", "pages/p00002.png", "ComicInfo.xml", "nooir-metadata.json"]);
  expect(new TextDecoder().decode(archive["ComicInfo.xml"])).toContain('<Page Image="0" Bookmark="synthetic-pages"/>');
  for (const number of [1, 2]) {
    const png = archive[`pages/p${String(number).padStart(5, "0")}.png`]!;
    const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
    expect([view.getUint32(16), view.getUint32(20)]).toEqual([480, 800]);
  }
});

test("reports a malformed local PDF without emitting output", async ({ page }) => {
  await openTools(page);
  await page.locator("#converter-files").setInputFiles({
    name: "broken.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a PDF"),
  });
  const downloaded: string[] = [];
  page.on("download", (item) => downloaded.push(item.suggestedFilename()));
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  await page.getByRole("tab", { name: /Activity Queue/ }).click();
  await expect(page.locator(".activity-list li")).toContainText("Error", { timeout: 15_000 });
  await expect(page.locator(".activity-list li small")).toContainText(/PDF/i);
  expect(downloaded).toEqual([]);
});

test("rejects a mismatched ZIP local header before archive expansion", async ({ page }) => {
  await openTools(page);
  const archive = zipSync({ "001.png": new Uint8Array([1, 2, 3]) });
  archive[30] ^= 0x01;
  await page.locator("#converter-files").setInputFiles({
    name: "broken.cbz", mimeType: "application/vnd.comicbook+zip", buffer: Buffer.from(archive),
  });
  const downloaded: string[] = [];
  page.on("download", (item) => downloaded.push(item.suggestedFilename()));
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  await page.getByRole("tab", { name: /Activity Queue/ }).click();
  await expect(page.locator(".activity-list li")).toContainText("Error", { timeout: 15_000 });
  await expect(page.locator(".activity-list li small")).toContainText(/local header disagrees/i);
  expect(downloaded).toEqual([]);
});

test("rejects a 301-page archive before raster conversion", async ({ page }) => {
  await openTools(page);
  const png = new Uint8Array(await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url)));
  const entries = Object.fromEntries(Array.from({ length: 301 }, (_, index) => [`pages/${String(index + 1).padStart(4, "0")}.png`, png]));
  const archive = zipSync(entries);
  await page.locator("#converter-files").setInputFiles({ name: "too-many-pages.zip", mimeType: "application/zip", buffer: Buffer.from(archive) });
  const downloaded: string[] = [];
  page.on("download", (item) => downloaded.push(item.suggestedFilename()));
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  await page.getByRole("tab", { name: /Activity Queue/ }).click();
  await expect(page.locator(".activity-list li small")).toContainText(/more than 300 pages/i, { timeout: 15_000 });
  expect(downloaded).toEqual([]);
});

test("stops an image archive before exceeding the 40-megapixel output budget", async ({ page }) => {
  await openTools(page);
  const png = new Uint8Array(await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url)));
  const entries = Object.fromEntries(Array.from({ length: 105 }, (_, index) => [`pages/${String(index + 1).padStart(4, "0")}.png`, png]));
  const archive = zipSync(entries);
  await page.locator("#converter-files").setInputFiles({ name: "pixel-budget.zip", mimeType: "application/zip", buffer: Buffer.from(archive) });
  const downloaded: string[] = [];
  page.on("download", (item) => downloaded.push(item.suggestedFilename()));
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  await page.getByRole("tab", { name: /Activity Queue/ }).click();
  await expect(page.locator(".activity-list li small")).toContainText(/40 megapixel memory limit/i, { timeout: 45_000 });
  expect(downloaded).toEqual([]);
});

test("cancels and retries a PDF conversion without partial output or starting later queue items", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openTools(page);
  const png = new Uint8Array(await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url)));
  const largePdf = makeBlankPdf(100);
  await page.locator("#converter-files").setInputFiles([
    { name: "long-book.pdf", mimeType: "application/pdf", buffer: largePdf },
    { name: "waiting.png", mimeType: "image/png", buffer: Buffer.from(png) },
  ]);
  const downloaded: string[] = [];
  page.on("download", (item) => downloaded.push(item.suggestedFilename()));
  await page.getByRole("tab", { name: /Activity Queue/ }).click();
  await expect(page.locator(".mobile-action-bar")).toBeVisible();
  await expect(page.locator(".mobile-action-bar").getByRole("button", { name: "Process queued jobs" })).toBeVisible();
  await mkdir(new URL("../docs/screenshots/", import.meta.url), { recursive: true });
  await page.screenshot({ path: new URL("../docs/screenshots/nooir-tools-mobile-queue.png", import.meta.url).pathname, animations: "disabled" });
  await page.locator(".mobile-action-bar").getByRole("button", { name: "Process queued jobs" }).click();
  await expect(page.locator(".activity-list li").first().locator("small")).toContainText("Rendered PDF page", { timeout: 20_000 });
  await page.locator(".mobile-action-bar").getByRole("button", { name: "Cancel conversion" }).click();
  await expect(page.locator(".activity-list li").first()).toContainText("Cancelled");
  await expect(page.locator(".activity-list li").nth(1)).toContainText("Queued");
  expect(downloaded).toEqual([]);

  const firstJob = page.locator(".activity-list li").first();
  const retryButton = firstJob.getByRole("button", { name: "Retry conversion of long-book.pdf" });
  await expect(retryButton).toBeVisible();
  expect((await retryButton.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await retryButton.click();
  await expect(firstJob.locator("small")).toContainText("Rendered PDF page", { timeout: 20_000 });
  await page.locator(".mobile-action-bar").getByRole("button", { name: "Cancel conversion" }).click();
  await expect(firstJob).toContainText("Cancelled");
  await expect(page.locator(".activity-list li").nth(1)).toContainText("Queued");
  expect(downloaded).toEqual([]);
});

test("mobile cancellation stops mixed-PDF reflow before producing a partial EPUB", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openTools(page);
  await page.getByLabel("Output format").selectOption("EPUB3");
  await page.locator("#converter-files").setInputFiles({ name: "long-mixed.pdf", mimeType: "application/pdf", buffer: makeBlankPdf(300) });
  await page.getByRole("checkbox", { name: "Reflow extractable PDF text" }).check();
  const downloaded: string[] = [];
  page.on("download", (item) => downloaded.push(item.suggestedFilename()));
  await page.getByRole("tab", { name: /Activity Queue/ }).click();
  const queueBar = page.locator(".mobile-action-bar");
  await queueBar.getByRole("button", { name: "Process queued jobs" }).click();
  const firstJob = page.locator(".activity-list li").first();
  await expect(firstJob).toContainText(/Preserved PDF page \d+ as an image/, { timeout: 20_000 });
  await queueBar.getByRole("button", { name: "Cancel conversion" }).click();
  await expect(firstJob).toContainText("Cancelled");
  expect(downloaded).toEqual([]);
});

test("mobile Activity Queue can save an actual conversion result without switching panes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openTools(page);
  const png = new Uint8Array(await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url)));
  await page.locator("#converter-files").setInputFiles({ name: "queue-save.png", mimeType: "image/png", buffer: Buffer.from(png) });
  await page.getByRole("tab", { name: /Activity Queue/ }).click();
  const queueBar = page.locator(".mobile-action-bar");
  await expect(queueBar.getByRole("button", { name: "Process queued jobs" })).toBeVisible();
  await queueBar.getByRole("button", { name: "Process queued jobs" }).click();
  await expect(queueBar.getByText("Converted file is ready. Save it or share it with an installed app.")).toBeVisible({ timeout: 20_000 });
  await expect(queueBar.getByText(/Manual device handoff.*does not upload files or perform remote installation\./)).toBeVisible();
  await expect(queueBar.getByRole("link", { name: "Open saved reader pages" })).toHaveAttribute("href", "#devices");
  const downloadWait = page.waitForEvent("download");
  await queueBar.getByRole("button", { name: "Save converted file" }).click();
  const download = await downloadWait;
  expect(download.suggestedFilename()).toBe("queue-save.xtch");
  const output = new Uint8Array(await readFile((await download.path())!));
  expect(inspectXtcBook(output, 1)).toMatchObject({ format: "XTCH", pageCount: 1, width: 480, height: 800 });
  const completedJob = page.locator(".activity-list li").first();
  await expect(completedJob).toContainText("Downloaded");
  await expect(completedJob.getByRole("link", { name: "Open reader pages for manual transfer" })).toHaveAttribute("href", "#devices");
});

test("mobile Activity Queue discard releases output and allows a retry", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openTools(page);
  const png = new Uint8Array(await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url)));
  await page.locator("#converter-files").setInputFiles({ name: "queue-discard.png", mimeType: "image/png", buffer: Buffer.from(png) });
  const downloaded: string[] = [];
  page.on("download", (download) => downloaded.push(download.suggestedFilename()));
  await page.getByRole("tab", { name: /Activity Queue/ }).click();
  const queueBar = page.locator(".mobile-action-bar");
  await queueBar.getByRole("button", { name: "Process queued jobs" }).click();
  await expect(queueBar.getByText("Converted file is ready. Save it or share it with an installed app.")).toBeVisible({ timeout: 20_000 });
  await expect(queueBar.getByRole("button", { name: "Save converted file" })).toBeVisible();
  await queueBar.getByRole("button", { name: "Discard temporary export" }).click();
  await expect(page.getByRole("button", { name: "Save converted file" })).toHaveCount(0);
  const job = page.locator(".activity-list li").first();
  await expect(job).toContainText("Discarded");
  await expect(job).toContainText("temporary output released");
  const retry = page.locator(".mobile-action-bar").getByRole("button", { name: "Retry conversion of queue-discard.png" });
  await expect(job.getByRole("button", { name: "Retry conversion of queue-discard.png" })).toBeVisible();
  await expect(retry).toBeVisible();
  await mkdir(new URL("../docs/screenshots/", import.meta.url), { recursive: true });
  await page.screenshot({ path: new URL("../docs/screenshots/nooir-tools-mobile-discarded-export.png", import.meta.url).pathname, animations: "disabled" });
  await retry.click();
  await expect(job).toContainText("Ready", { timeout: 20_000 });
  await expect(job).toContainText("ready to save queue-discard.xtch");
  expect(downloaded).toEqual([]);
});

test("imports an image-led EPUB in spine order without remote resource access", async ({ page }) => {
  const png = new Uint8Array(await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url)));
  const epub = zipSync({
    mimetype: [Buffer.from("application/epub+zip"), { level: 0 }],
    "META-INF/container.xml": Buffer.from("<container xmlns='urn:oasis:names:tc:opendocument:xmlns:container'><rootfiles><rootfile full-path='OPS/book.opf'/></rootfiles></container>"),
    "OPS/book.opf": Buffer.from("<package xmlns='http://www.idpf.org/2007/opf'><manifest><item id='chapter' href='text/chapter.xhtml' media-type='application/xhtml+xml'/><item id='page' href='images/page.png' media-type='image/png'/></manifest><spine page-progression-direction='rtl'><itemref idref='chapter'/></spine></package>"),
    "OPS/text/chapter.xhtml": Buffer.from("<html xmlns='http://www.w3.org/1999/xhtml'><body><img src='../images/page.png' alt=''/></body></html>"),
    "OPS/images/page.png": png,
  });
  await openTools(page);
  const toolsShell = page.locator(".book-tools-shell");
  await toolsShell.evaluate((element) => element.scrollIntoView({ block: "start", behavior: "auto" }));
  await expect(toolsShell).toBeInViewport();
  await page.locator("#converter-files").setInputFiles({ name: "synthetic-images.epub", mimeType: "application/epub+zip", buffer: Buffer.from(epub) });
  const downloadWait = page.waitForEvent("download", { timeout: 20_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  let download;
  try { download = await downloadWait; }
  catch {
    await page.getByRole("tab", { name: /Activity Queue/ }).click();
    throw new Error("EPUB conversion failed: " + await page.locator(".activity-list li small").textContent());
  }
  expect(download.suggestedFilename()).toBe("synthetic-images.xtch");
  await expect(page.getByRole("img", { name: /Original source page/ })).toBeVisible();
});

test("converts an image-led EPUB into a profile-sized Hub EPUB 3", async ({ page }) => {
  const png = new Uint8Array(await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url)));
  const epub = zipSync({
    mimetype: [Buffer.from("application/epub+zip"), { level: 0 }],
    "META-INF/container.xml": Buffer.from("<container xmlns='urn:oasis:names:tc:opendocument:xmlns:container'><rootfiles><rootfile full-path='OPS/book.opf'/></rootfiles></container>"),
    "OPS/book.opf": Buffer.from("<package xmlns='http://www.idpf.org/2007/opf'><manifest><item id='chapter' href='text/chapter.xhtml' media-type='application/xhtml+xml'/><item id='page' href='images/page.png' media-type='image/png'/></manifest><spine page-progression-direction='rtl'><itemref idref='chapter'/></spine></package>"),
    "OPS/text/chapter.xhtml": Buffer.from("<html xmlns='http://www.w3.org/1999/xhtml'><body><img src='../images/page.png' alt='Page 1'/></body></html>"),
    "OPS/images/page.png": png,
  });
  await openTools(page);
  await page.getByLabel("Output format").selectOption("EPUB3");
  await page.locator("#converter-files").setInputFiles({ name: "synthetic-images.epub", mimeType: "application/epub+zip", buffer: Buffer.from(epub) });
  const downloadWait = page.waitForEvent("download", { timeout: 20_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await downloadWait;
  expect(download.suggestedFilename()).toBe("synthetic-images.epub");
  const archive = unzipSync(new Uint8Array(await readFile((await download.path())!)));
  expect(Object.keys(archive)).toContain("OEBPS/images/p00001.png");
  const image = archive["OEBPS/images/p00001.png"]!;
  const view = new DataView(image.buffer, image.byteOffset, image.byteLength);
  expect([view.getUint32(16), view.getUint32(20)]).toEqual([480, 800]);
  expect(new TextDecoder().decode(archive["OEBPS/text/p00001.xhtml"])).toContain("../images/p00001.png");
});

test("converts multi-spine EPUB pages with irregular source dimensions in spine order", async ({ page }) => {
  const epub = makeMultiSpineIrregularEpub();
  const sourceArchive = unzipSync(new Uint8Array(epub));
  const sourcePages = readImagePagesFromEpub(sourceArchive);
  expect(readImagePackageFromEpub(sourceArchive).metadata)
    .toMatchObject({ title: "Fixture Collection", author: "Fixture Author", description: "Synthetic metadata only", language: "fi", publisher: "Fixture Press", rights: "Synthetic rights", genres: ["Adventure", "Drama"], rightToLeft: false });
  expect(sourcePages.map(([name]) => name)).toEqual(multiSpineSourcePages.map((page) => page.name));
  expect(readImagePageEntriesFromEpub(sourceArchive).map(({ chapter }) => chapter))
    .toEqual(["Section 1", "Section 2", "Section 2", "Section 3"]);
  await page.addInitScript(() => {
    localStorage.setItem("nooir-render-settings-v1", JSON.stringify({ dither: false, renderAlgorithm: "LEGACY" }));
  });
  await openTools(page);
  const decodedSourceSizes = await page.evaluate(async (pages) => Promise.all(pages.map(async ({ name, base64 }) => {
    const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/bmp" }));
    const result = { name, width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return result;
  })), sourcePages.map(([name, bytes]) => ({ name, base64: Buffer.from(bytes).toString("base64") })));
  expect(decodedSourceSizes).toEqual(multiSpineSourcePages);
  await page.getByLabel("Output format").selectOption("CBZ");
  await page.locator("#converter-files").setInputFiles({ name: "multi-spine-irregular.epub", mimeType: "application/epub+zip", buffer: Buffer.from(epub) });
  const downloadPromise = page.waitForEvent("download", { timeout: 20_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("Fixture Collection.cbz");
  const archive = unzipSync(new Uint8Array(await readFile((await download.path())!)));
  const comicInfo = new TextDecoder().decode(archive["ComicInfo.xml"]);
  expect(comicInfo).toContain("<Title>Fixture Collection</Title>");
  expect(comicInfo).toContain("<Writer>Fixture Author</Writer>");
  expect(comicInfo).toContain("<Summary>Synthetic metadata only</Summary>");
  expect(comicInfo).toContain("<Publisher>Fixture Press</Publisher>");
  expect(comicInfo).toContain("<Genre>Adventure, Drama</Genre>");
  expect(comicInfo).toContain("<LanguageISO>fi</LanguageISO>");
  expect(JSON.parse(new TextDecoder().decode(archive["nooir-metadata.json"]))).toMatchObject({ title: "Fixture Collection", author: "Fixture Author", description: "Synthetic metadata only", publisher: "Fixture Press", rights: "Synthetic rights", genres: ["Adventure", "Drama"], language: "fi" });
  expect(comicInfo).toContain('<Page Image="0" Bookmark="Section 1"/>');
  expect(comicInfo).toContain('<Page Image="1" Bookmark="Section 2"/>');
  expect(comicInfo).toContain('<Page Image="5" Bookmark="Section 3"/>');
  const pageNames = Object.keys(archive).filter((name) => name.startsWith("pages/"));
  // Hub keeps the first source page whole, then splits this 2 × 7 long strip into three safe vertical slices.
  expect(pageNames).toEqual([
    "pages/p00001.png", "pages/p00002.png", "pages/p00003.png",
    "pages/p00004.png", "pages/p00005.png", "pages/p00006.png",
  ]);
  const encoded = pageNames.map((name) => Buffer.from(archive[name]!).toString("base64"));
  const pages = await page.evaluate(async (pngPages) => Promise.all(pngPages.map(async (base64) => {
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not inspect the exported page.");
    context.drawImage(bitmap, 0, 0);
    const [red, green, blue] = context.getImageData(Math.floor(bitmap.width / 2), Math.floor(bitmap.height / 2), 1, 1).data;
    const dimensions = [bitmap.width, bitmap.height];
    bitmap.close();
    return { dimensions, pixel: [red, green, blue] };
  })), encoded);
  expect(pages.map((item) => item.dimensions)).toEqual(Array.from({ length: pageNames.length }, () => [480, 800]));
  expect(pages.map((item) => item.pixel)).toEqual(multiSpineOutputGray.map((gray) => [gray, gray, gray]));

  await page.goto("/");
  for (const format of ["EPUB2", "EPUB3"] as const) {
    const converted = await page.evaluate(async ({ sourceBytes, format }) => {
      const worker = new Worker(new URL("/src/tools/conversionWorker.ts", location.origin), { type: "module" });
      try {
        return await new Promise<{ bytes: number[]; pageCount: number }>((resolve, reject) => {
          const timeout = window.setTimeout(() => reject(new Error(`${format} multi-spine conversion timed out.`)), 20_000);
          worker.addEventListener("message", (event: MessageEvent) => {
            if (event.data.id !== "multi-spine-epub-export") return;
            if (event.data.type === "error") { clearTimeout(timeout); reject(new Error(event.data.message)); }
            if (event.data.type === "result") {
              clearTimeout(timeout);
              resolve({ bytes: Array.from(new Uint8Array(event.data.bytes)), pageCount: event.data.details.pageCount });
            }
          });
          worker.postMessage({
            id: "multi-spine-epub-export", action: "convert",
            file: new File([Uint8Array.from(sourceBytes)], "multi-spine-irregular.epub", { type: "application/epub+zip" }),
            device: "x4", format, title: format === "EPUB2" ? "" : "multi-spine-irregular", dither: false, renderAlgorithm: "LEGACY",
            epubDirectionMode: format === "EPUB2" ? "AUTO" : "RTL",
            manga: {
              layout: "AUTO", cropWhiteMargins: false, splitSpreads: true, rightToLeft: true,
              orientation: "PORTRAIT", overlapPercent: 8, panelMode: "OFF",
              showFullPageBeforeSplits: false, contextPeekPercent: 0, enlargeOversizedSplits: true,
              minimumScreenFillPercent: 50, keepChapterFirstPageWhole: true,
            },
          });
        });
      } finally { worker.terminate(); }
    }, { sourceBytes: Array.from(epub), format });
    expect(converted.pageCount).toBe(multiSpineOutputGray.length);
    const output = unzipSync(Uint8Array.from(converted.bytes));
    const outputPages = readImagePagesFromEpub(output);
    const navigation = new TextDecoder().decode(output[format === "EPUB3" ? "OEBPS/nav.xhtml" : "OEBPS/toc.ncx"]);
    expect(navigation).toContain("Section 1");
    expect(navigation).toContain("Section 2");
    expect(navigation).toContain("Section 3");
    if (format === "EPUB3") {
      expect(navigation).toContain('<a href="text/p00002.xhtml">Section 2</a>');
      expect(navigation).toContain('<a href="text/p00006.xhtml">Section 3</a>');
    } else {
      expect(navigation).toContain("<text>Section 2</text></navLabel><content src=\"text/p00002.xhtml\"");
      expect(navigation).toContain("<text>Section 3</text></navLabel><content src=\"text/p00006.xhtml\"");
    }
    expect(outputPages.map(([name]) => name)).toEqual(multiSpineOutputGray.map((_, index) =>
      `OEBPS/images/p${String(index + 1).padStart(5, "0")}.png`));
    const outputOpf = new TextDecoder().decode(output["OEBPS/package.opf"]);
    expect(outputOpf).toContain(`<dc:title>${format === "EPUB2" ? "Fixture Collection" : "multi-spine-irregular"}</dc:title>`);
    if (format === "EPUB3") expect(outputOpf).toContain('<spine page-progression-direction="rtl">');
    expect(outputOpf).toContain("<dc:creator>Fixture Author</dc:creator>");
    expect(outputOpf).toContain("<dc:description>Synthetic metadata only</dc:description>");
    expect(outputOpf).toContain("<dc:language>fi</dc:language>");
    expect(outputOpf).toContain("<dc:publisher>Fixture Press</dc:publisher>");
    if (format === "EPUB3") expect(outputOpf).toContain("<dc:rights>Synthetic rights</dc:rights>");
    else expect(outputOpf).not.toContain("<dc:rights>");
    expect(outputOpf).toContain("<dc:subject>Adventure</dc:subject><dc:subject>Drama</dc:subject>");
    const inspected = await page.evaluate(async (pngs) => Promise.all(pngs.map(async (base64) => {
      const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
      try {
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height), context = canvas.getContext("2d")!;
        context.drawImage(bitmap, 0, 0);
        const pixel = context.getImageData(Math.floor(bitmap.width / 2), Math.floor(bitmap.height / 2), 1, 1).data;
        return { width: bitmap.width, height: bitmap.height, pixel: [pixel[0], pixel[1], pixel[2]] };
      } finally { bitmap.close(); }
    })), outputPages.map(([, bytes]) => Buffer.from(bytes).toString("base64")));
    expect(inspected.map(({ width, height }) => ({ width, height }))).toEqual(Array.from({ length: 6 }, () => ({ width: 480, height: 800 })));
    expect(inspected.map(({ pixel }) => pixel)).toEqual(multiSpineOutputGray.map((gray) => [gray, gray, gray]));
  }
});

test("exports image-led EPUB metadata and chapters into an inspectable Hub XTCH book", async ({ page }) => {
  const epub = makeMultiSpineIrregularEpub();
  await openTools(page);
  const bytes = await page.evaluate(async ({ sourceBytes }) => {
    const worker = new Worker(new URL("/src/tools/conversionWorker.ts", location.origin), { type: "module" });
    try {
      return await new Promise<number[]>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("XTCH EPUB conversion timed out.")), 20_000);
        worker.addEventListener("message", (event: MessageEvent) => {
          if (event.data.id !== "epub-xtch-metadata") return;
          if (event.data.type === "error") { clearTimeout(timeout); reject(new Error(event.data.message)); }
          if (event.data.type === "result") { clearTimeout(timeout); resolve(Array.from(new Uint8Array(event.data.bytes))); }
        });
        worker.postMessage({
          id: "epub-xtch-metadata", action: "convert",
          file: new File([Uint8Array.from(sourceBytes)], "multi-spine-irregular.epub", { type: "application/epub+zip" }),
          device: "x4", format: "XTCH", title: "", dither: false, renderAlgorithm: "LEGACY", epubDirectionMode: "AUTO",
          manga: { layout: "AUTO", cropWhiteMargins: false, splitSpreads: true, rightToLeft: true, orientation: "PORTRAIT", overlapPercent: 8, panelMode: "OFF", showFullPageBeforeSplits: false, contextPeekPercent: 0, enlargeOversizedSplits: true, minimumScreenFillPercent: 50, keepChapterFirstPageWhole: true },
        });
      });
    } finally { worker.terminate(); }
  }, { sourceBytes: Array.from(epub) });
  const inspection = inspectXtcBook(Uint8Array.from(bytes));
  expect(inspection).toMatchObject({
    format: "XTCH", pageCount: 6, title: "Fixture Collection", author: "Fixture Author", direction: "LTR", coverPage: null,
    chapters: [
      { name: "Section 1", firstPage: 0, lastPage: 0 },
      { name: "Section 2", firstPage: 1, lastPage: 4 },
      { name: "Section 3", firstPage: 5, lastPage: 5 },
    ],
  });
});

test("converts an image-led EPUB into Hub CBZ with local images only", async ({ page }) => {
  const png = new Uint8Array(await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url)));
  const epub = zipSync({
    mimetype: [Buffer.from("application/epub+zip"), { level: 0 }],
    "META-INF/container.xml": Buffer.from("<container xmlns='urn:oasis:names:tc:opendocument:xmlns:container'><rootfiles><rootfile full-path='OPS/book.opf'/></rootfiles></container>"),
    "OPS/book.opf": Buffer.from("<package xmlns='http://www.idpf.org/2007/opf'><manifest><item id='chapter' href='text/chapter.xhtml' media-type='application/xhtml+xml'/><item id='page' href='images/page.png' media-type='image/png'/></manifest><spine page-progression-direction='rtl'><itemref idref='chapter'/></spine></package>"),
    "OPS/text/chapter.xhtml": Buffer.from("<html xmlns='http://www.w3.org/1999/xhtml'><body><img src='../images/page.png' alt='Page 1'/></body></html>"),
    "OPS/images/page.png": png,
  });
  await openTools(page);
  await page.getByLabel("Output format").selectOption("CBZ");
  await page.locator("#converter-files").setInputFiles({ name: "synthetic-images.epub", mimeType: "application/epub+zip", buffer: Buffer.from(epub) });
  const downloadWait = page.waitForEvent("download", { timeout: 20_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await downloadWait;
  expect(download.suggestedFilename()).toBe("synthetic-images.cbz");
  const archive = unzipSync(new Uint8Array(await readFile((await download.path())!)));
  expect(Object.keys(archive)).toEqual(["pages/p00001.png", "ComicInfo.xml", "nooir-metadata.json"]);
  const pageImage = archive["pages/p00001.png"]!;
  const view = new DataView(pageImage.buffer, pageImage.byteOffset, pageImage.byteLength);
  expect([view.getUint32(16), view.getUint32(20)]).toEqual([480, 800]);
  expect(new TextDecoder().decode(archive["ComicInfo.xml"])).toContain('<Page Image="0" Bookmark="synthetic-images"/>');
});

test("preserves a manifest-designated EPUB cover as the first CBZ cover page", async ({ page }) => {
  const png = new Uint8Array(await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url)));
  const epub = zipSync({
    mimetype: [Buffer.from("application/epub+zip"), { level: 0 }],
    "META-INF/container.xml": Buffer.from("<container xmlns='urn:oasis:names:tc:opendocument:xmlns:container'><rootfiles><rootfile full-path='OPS/book.opf'/></rootfiles></container>"),
    "OPS/book.opf": Buffer.from("<package xmlns='http://www.idpf.org/2007/opf'><metadata xmlns:dc='http://purl.org/dc/elements/1.1/'><dc:title>Cover Book</dc:title></metadata><manifest><item id='cover' href='images/cover.png' media-type='image/png' properties='cover-image'/><item id='chapter' href='text/chapter.xhtml' media-type='application/xhtml+xml'/></manifest><spine><itemref idref='chapter'/></spine></package>"),
    "OPS/text/chapter.xhtml": Buffer.from("<html xmlns='http://www.w3.org/1999/xhtml'><body><img src='../images/cover.png' alt=''/></body></html>"),
    "OPS/images/cover.png": png,
  });
  await openTools(page);
  await page.getByLabel("Output format").selectOption("CBZ");
  await page.locator("#converter-files").setInputFiles({ name: "cover-source.epub", mimeType: "application/epub+zip", buffer: Buffer.from(epub) });
  const downloadPromise = page.waitForEvent("download", { timeout: 20_000 });
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("Cover Book.cbz");
  const output = unzipSync(new Uint8Array(await readFile((await download.path())!)));
  const comicInfo = new TextDecoder().decode(output["ComicInfo.xml"]);
  expect(comicInfo).toContain('<Page Image="0" Type="FrontCover" Bookmark="Section 1"/>');
  expect(comicInfo).toContain('<Page Image="1"/>');
  expect(comicInfo).toContain("<PageCount>2</PageCount>");
});

test("compression-only preserves archive members byte-for-byte", async ({ page }) => {
  await openTools(page);
  await page.getByLabel("Output format").selectOption("COMPRESS");
  const original = new Uint8Array([1, 7, 3, 9, 5]);
  const archive = zipSync({ "assets/readme.bin": original });
  await page.locator("#converter-files").setInputFiles({ name: "source.zip", mimeType: "application/zip", buffer: Buffer.from(archive) });
  const waitDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await waitDownload;
  expect(download.suggestedFilename()).toBe("source_compressed.zip");
  const path = await download.path();
  const expanded = unzipSync(new Uint8Array(await readFile(path!)));
  expect([...expanded["assets/readme.bin"]!]).toEqual([...original]);
});

test("compression-only preserves synthetic CBZ pages and metadata byte-for-byte", async ({ page }) => {
  await openTools(page);
  await page.getByLabel("Output format").selectOption("COMPRESS");
  const original = {
    "pages/p00001.png": new Uint8Array(await readFile(new URL("../tests/fixtures/hub-smart-compression-line-art-v1/original.png", import.meta.url))),
    "ComicInfo.xml": Buffer.from("<ComicInfo><Title>Synthetic</Title><Page Image=\"0\"/></ComicInfo>", "utf8"),
    "nooir-metadata.json": Buffer.from('{"title":"Synthetic","tags":["fixture"]}', "utf8"),
  };
  const archive = zipSync(original, { level: 0 });
  await page.locator("#converter-files").setInputFiles({ name: "synthetic.cbz", mimeType: "application/vnd.comicbook+zip", buffer: Buffer.from(archive) });
  const waitDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await waitDownload;
  expect(download.suggestedFilename()).toBe("synthetic_compressed.cbz");
  const path = await download.path();
  const expanded = unzipSync(new Uint8Array(await readFile(path!)));
  expect(Object.keys(expanded)).toEqual(Object.keys(original));
  for (const [name, bytes] of Object.entries(original)) expect([...expanded[name]!]).toEqual([...bytes]);
});

test("mobile compression-only reports stages and cancels without a partial download", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openTools(page);
  await page.getByLabel("Output format").selectOption("COMPRESS");
  const payload = new Uint8Array(32 * 1024 * 1024);
  for (let index = 0; index < payload.length; index++) payload[index] = index % 251;
  const archive = zipSync({ "synthetic/payload.bin": payload }, { level: 9 });
  await page.locator("#converter-files").setInputFiles({ name: "synthetic-large.cbz", mimeType: "application/vnd.comicbook+zip", buffer: Buffer.from(archive) });
  const downloads: string[] = [];
  page.on("download", (download) => downloads.push(download.suggestedFilename()));
  await page.getByRole("tab", { name: /Activity Queue/ }).click();
  const queueBar = page.locator(".mobile-action-bar");
  await queueBar.getByRole("button", { name: "Process queued jobs" }).click();
  const job = page.locator(".activity-list li").first();
  await expect(job.locator("small")).toContainText("Repacking archive members locally", { timeout: 20_000 });
  await queueBar.getByRole("button", { name: "Cancel conversion" }).click();
  await expect(job).toContainText("Cancelled");
  expect(downloads).toEqual([]);
});

test("compression-only rejects a loose image instead of wrapping it in a ZIP", async ({ page }) => {
  await openTools(page);
  await page.getByLabel("Output format").selectOption("COMPRESS");
  const png = new Uint8Array(await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url)));
  await page.locator("#converter-files").setInputFiles({ name: "loose-page.png", mimeType: "image/png", buffer: Buffer.from(png) });
  const downloads: string[] = [];
  page.on("download", (download) => downloads.push(download.suggestedFilename()));
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  await page.getByRole("tab", { name: /Activity Queue/ }).click();
  await expect(page.locator(".activity-list li small")).toContainText(/Compression only accepts ZIP, CBZ or EPUB archives/i);
  expect(downloads).toEqual([]);
});

test("compression-only keeps a text EPUB valid and preserves every member", async ({ page }) => {
  await openTools(page);
  await page.getByLabel("Output format").selectOption("COMPRESS");
  const encoder = new TextEncoder();
  const members = {
    mimetype: encoder.encode("application/epub+zip"),
    "META-INF/container.xml": encoder.encode("container metadata"),
    "OPS/book.opf": encoder.encode("package metadata ".repeat(200)),
    "OPS/chapter.xhtml": encoder.encode("A text-only EPUB chapter. ".repeat(300)),
  };
  const archive = zipSync({ mimetype: [members.mimetype, { level: 0 }], ...Object.fromEntries(Object.entries(members).filter(([name]) => name !== "mimetype")) }, { level: 0 });
  await page.locator("#converter-files").setInputFiles({ name: "text-book.epub", mimeType: "application/epub+zip", buffer: Buffer.from(archive) });
  const waitDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Convert 1 queued item" }).click();
  const download = await waitDownload;
  expect(download.suggestedFilename()).toBe("text-book_compressed.epub");
  const bytes = new Uint8Array(await readFile(await download.path()!));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  expect(view.getUint32(0, true)).toBe(0x04034b50);
  expect(new TextDecoder().decode(bytes.subarray(30, 30 + view.getUint16(26, true)))).toBe("mimetype");
  expect(view.getUint16(8, true)).toBe(0);
  const expanded = unzipSync(bytes);
  expect(Object.keys(expanded)).toEqual(Object.keys(members));
  for (const [name, member] of Object.entries(members)) expect([...expanded[name]!]).toEqual([...member]);
});

test("extracts manually supplied public CORS pages into a local EPUB", async ({ page }) => {
  await page.route("https://stories.example/**", (route) => route.fulfill({
    status: 200,
    contentType: "text/html; charset=utf-8",
    headers: { "access-control-allow-origin": "http://127.0.0.1:4173" },
    body: "<!doctype html><html><head><title>Example chapter</title></head><body><article><h1>Example chapter</h1><p>This chapter contains enough public text for the browser reader to extract and save it locally.</p><p>A second paragraph stays in order.</p></article></body></html>",
  }));
  await openTools(page);
  await page.getByRole("tab", { name: "Web links / novels" }).click();
  await page.getByLabel(/Public HTTPS links/).fill("https://stories.example/novel/chapter-1");
  const waitDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Create local EPUB" }).click();
  const download = await waitDownload;
  expect(download.suggestedFilename()).toMatch(/Example chapter\.epub/);
  const file = new Uint8Array(await readFile(await download.path()!));
  const archive = unzipSync(file);
  expect(new TextDecoder().decode(archive["OEBPS/chapter-1.xhtml"])).toContain("enough public text");
});

test("installation actions remain disabled while the release key is unconfigured", async ({ page }) => {
  await page.route("https://api.github.com/**", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify([{
      id: 1, tag_name: "synthetic", name: "Synthetic release", prerelease: false,
      published_at: "2026-10-01T00:00:00Z", html_url: "https://github.com/toshio2011/folio-nooir/releases/tag/synthetic",
      body: "Test release", assets: [],
    }]),
  }));
  await openInstaller(page);
  await expect(page.getByRole("button", { name: /No firmware BIN in this release/ })).toBeDisabled();
  await expect(page.getByText(/does not contain the signed nooir-release-manifest.json asset/i)).toBeVisible();
});

test("offers independent manual BIN download and checks the saved file against GitHub metadata", async ({ page }) => {
  const firmware = Buffer.from([0x01, 0x09, 0x20, 0x7f]);
  const checksum = createHash("sha256").update(firmware).digest("hex");
  await page.route("https://api.github.com/**", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify([{
      id: 2, tag_name: "synthetic-manual", name: "Synthetic manual release", prerelease: false,
      published_at: "2026-10-01T00:00:00Z", html_url: "https://github.com/toshio2011/folio-nooir/releases/tag/synthetic-manual",
      body: "Synthetic release for the manual download workflow", assets: [
        { id: 3, name: "firmware.bin", size: firmware.byteLength, digest: "sha256:" + checksum, browser_download_url: "https://github.com/toshio2011/folio-nooir/releases/download/synthetic-manual/firmware.bin" },
        { id: 4, name: "SHA256SUMS.txt", size: 80, browser_download_url: "https://github.com/toshio2011/folio-nooir/releases/download/synthetic-manual/SHA256SUMS.txt" },
      ],
    }]),
  }));
  await openInstaller(page);
  const link = page.getByRole("link", { name: /Download firmware.bin from GitHub/ });
  await expect(link).toHaveAttribute("href", "https://github.com/toshio2011/folio-nooir/releases/download/synthetic-manual/firmware.bin");
  await expect(page.getByRole("link", { name: /download SHA256SUMS.txt/ })).toBeVisible();
  await page.locator("#install input[type=file][accept='.bin,application/octet-stream']").setInputFiles({ name: "firmware.bin", mimeType: "application/octet-stream", buffer: firmware });
  await expect(page.locator(".manual-verify-result")).toContainText(/size and SHA-256 match/i);
  expect(await page.locator(".manual-verify-result").getAttribute("class")).toContain("is-valid");
  await page.locator("#install input[type=file][accept='.bin,application/octet-stream']").setInputFiles({ name: "firmware.bin", mimeType: "application/octet-stream", buffer: Buffer.from([9, 8, 7, 6]) });
  await expect(page.locator(".manual-verify-result")).toContainText(/SHA-256 mismatch/i);
  expect(await page.locator(".manual-verify-result").getAttribute("class")).toContain("is-warn");
});

test("mobile book workflow supports portrait, landscape, preview gestures, save and share", async ({ browser }) => {
  test.setTimeout(60_000);
  const context = await browser.newContext({
    viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true,
    userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36",
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { configurable: true, value: (data: ShareData) => Boolean(data.files?.length) });
    Object.defineProperty(navigator, "share", { configurable: true, value: async (data: ShareData) => {
      (window as Window & { __nooirSharedName?: string }).__nooirSharedName = data.files?.[0]?.name;
    } });
  });
  await openTools(page);
  const toolsShell = page.locator(".book-tools-shell");
  await toolsShell.evaluate((element) => element.scrollIntoView({ block: "start", behavior: "auto" }));
  await expect(toolsShell).toBeInViewport();
  await expect(page.getByRole("navigation", { name: "Conversion workflow" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Take a photo" })).toBeVisible();
  const documentWidth = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    viewport: visualViewport?.width ?? document.documentElement.clientWidth,
  }));
  expect(documentWidth.document).toBeLessThanOrEqual(documentWidth.viewport + 1);
  const shellWidth = await toolsShell.evaluate((element) => ({ scroll: element.scrollWidth, client: element.clientWidth }));
  expect(shellWidth.scroll).toBeLessThanOrEqual(shellWidth.client + 1);
  await mkdir(new URL("../docs/screenshots/", import.meta.url), { recursive: true });
  await page.screenshot({ path: new URL("../docs/screenshots/nooir-tools-mobile-portrait.png", import.meta.url).pathname, animations: "disabled" });

  await page.locator(".mobile-workflow button").nth(3).click();
  const settings = page.getByRole("dialog", { name: "Conversion settings" });
  await expect(settings).toBeVisible();
  await settings.getByText("Verified panel settings · XTC / XTCH").click();
  await expect(settings.getByLabel("Panel mode")).toBeEnabled();
  await settings.getByLabel("Panel mode").selectOption("PANEL_BY_PANEL");
  await expect(settings.getByLabel("Context Peek")).toBeEnabled();
  const settingsDone = settings.getByRole("button", { name: "Done" });
  await settingsDone.focus();
  await settingsDone.press("Enter");
  await expect(settings).not.toBeVisible();

  const png = new Uint8Array(await readFile(new URL("../tests/fixtures/synthetic-page.png", import.meta.url)));
  const comic = zipSync({ "001.png": png, "002.png": png });
  await page.locator("#converter-files").setInputFiles([
    { name: "mobile-book.cbz", mimeType: "application/vnd.comicbook+zip", buffer: Buffer.from(comic) },
    { name: "mobile-book-2.cbz", mimeType: "application/vnd.comicbook+zip", buffer: Buffer.from(comic) },
  ]);
  await expect(page.locator(".mobile-queued-file")).toHaveCount(2);
  await page.locator(".mobile-workflow button").nth(4).click();
  await expect(page.locator(".input-message")).toContainText("Run a conversion first");

  await page.getByRole("button", { name: "Convert next item" }).click();
  await expect(page.locator(".mobile-progress-block")).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.locator(".mobile-background-notice")).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: false });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.getByText("Converted file is ready. Save it or share it with an installed app.")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Open full-screen preview" }).click();
  const preview = page.getByRole("dialog", { name: "mobile-book.xtch" });
  await expect(preview).toBeVisible();
  await expect(preview).toContainText("Page 1 of 2");
  await preview.getByRole("button", { name: "Zoom in" }).click();
  await expect(preview.getByText("125%")).toBeVisible();
  await preview.getByRole("button", { name: "Converted" }).click();
  await page.locator(".fullscreen-preview-stage").evaluate((element) => {
    const create = (x: number) => new Touch({ identifier: 1, target: element, clientX: x, clientY: 220 });
    const start = create(300), end = create(40);
    element.dispatchEvent(new TouchEvent("touchstart", { touches: [start], changedTouches: [start], bubbles: true }));
    element.dispatchEvent(new TouchEvent("touchend", { touches: [], changedTouches: [end], bubbles: true }));
  });
  await expect(preview).toContainText("Page 2 of 2");
  await preview.getByRole("button", { name: "Close preview" }).click();
  await page.getByRole("button", { name: "Share file…" }).click();
  await expect(page.getByText("The converted file was shared.")).toBeVisible();
  expect(await page.evaluate(() => (window as Window & { __nooirSharedName?: string }).__nooirSharedName)).toBe("mobile-book.xtch");

  await page.getByRole("button", { name: "Convert next item" }).click();
  await expect(page.getByText("Converted file is ready. Save it or share it with an installed app.")).toBeVisible({ timeout: 20_000 });
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save converted file" }).click();
  const saved = await downloadPromise;
  expect(saved.suggestedFilename()).toBe("mobile-book-2.xtch");

  await page.setViewportSize({ width: 667, height: 390 });
  await toolsShell.evaluate((element) => element.scrollIntoView({ block: "start", behavior: "auto" }));
  await expect(toolsShell).toBeInViewport();
  await expect(page.getByRole("navigation", { name: "Conversion workflow" })).toBeVisible();
  const landscapeWidth = await toolsShell.evaluate((element) => ({ scroll: element.scrollWidth, client: element.clientWidth }));
  expect(landscapeWidth.scroll).toBeLessThanOrEqual(landscapeWidth.client + 1);
  await page.screenshot({ path: new URL("../docs/screenshots/nooir-tools-mobile-landscape.png", import.meta.url).pathname, animations: "disabled" });
  await context.close();
});

test("temporary backup chunks resume only in the same tab and diagnostic scope, then expire", async ({ page }) => {
  await page.goto("/");
  const created = await page.evaluate(async () => {
    const loadSourceModule = (specifier: string) => import(specifier);
    const { createBackupResumeVault } = await loadSourceModule("/src/installer/backupResumeVault.ts");
    const { referenceLayouts } = await loadSourceModule("/src/installer/partition.ts") as {
      referenceLayouts: Array<{ id: string; entries: Array<{ type: number; subtype: number; offset: number; size: number; label: string }> }>;
    };
    const profile = referenceLayouts.find((entry) => entry.id === "x4-crosspoint")!;
    const device = {
      modelId: "x4", identitySource: "read-only-diagnostic", chipName: "ESP32-C3", selectedModelMatchesLayout: true,
      boardRevision: "x4-rev-fixture", firmwareIdentity: "folio-nooir-fixture", flashSizeBytes: 0x1000000,
      layoutId: "x4-crosspoint", partitionTableSha256: "a".repeat(64),
      partitions: profile.entries.map((entry) => ({ ...entry, flags: 0 })),
    } as const;
    const scope = { kind: "firmware-partition" as const, range: { flashOffset: 0x9000, partitionLabel: "nvs" }, byteLength: 0x5000 };
    const context = { sessionStorage, device, deviceIdentityToken: "b".repeat(64), scope, acceptTemporaryLocalStorage: true, ttlMs: 60_000 };
    const databaseName = `nooir-resume-e2e-${crypto.randomUUID()}`;
    const vault = createBackupResumeVault({ databaseName, now: () => 1_800_000_000_000 });
    const blocked = await vault.create({ ...context, acceptTemporaryLocalStorage: false }).then(() => false, () => true);
    const session = await vault.create(context);
    const state = await session.append(new Uint8Array([11, 22, 33, 44, 55]));
    const open = indexedDB.open(databaseName);
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const rawChunk = await new Promise<{ ciphertext: number[]; keyExtractable: boolean }>((resolve, reject) => {
      const transaction = database.transaction(["chunks", "sessions"], "readonly");
      const chunkRequest = transaction.objectStore("chunks").get([session.id, 0]);
      const sessionRequest = transaction.objectStore("sessions").get(session.id);
      transaction.oncomplete = () => resolve({ ciphertext: [...new Uint8Array(chunkRequest.result.ciphertext)], keyExtractable: sessionRequest.result.key.extractable });
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
    await vault.close();
    return { id: session.id, databaseName, state, blocked, tabSessionId: sessionStorage.getItem("nooir.backup.resume.tab-session.v1"), rawChunk };
  });

  expect(created.blocked).toBe(true);
  expect(created.state.completedBytes).toBe(5);
  expect(created.rawChunk.ciphertext).not.toEqual([11, 22, 33, 44, 55]);
  expect(created.rawChunk.keyExtractable).toBe(false);
  expect(created.tabSessionId).toMatch(/^[a-f0-9]{32}$/);

  await page.reload();
  const resumed = await page.evaluate(async ({ id, databaseName, tabSessionId }) => {
    const loadSourceModule = (specifier: string) => import(specifier);
    const { createBackupResumeVault } = await loadSourceModule("/src/installer/backupResumeVault.ts");
    const { referenceLayouts } = await loadSourceModule("/src/installer/partition.ts") as {
      referenceLayouts: Array<{ id: string; entries: Array<{ type: number; subtype: number; offset: number; size: number; label: string }> }>;
    };
    const profile = referenceLayouts.find((entry) => entry.id === "x4-crosspoint")!;
    const device = {
      modelId: "x4", identitySource: "read-only-diagnostic", chipName: "ESP32-C3", selectedModelMatchesLayout: true,
      boardRevision: "x4-rev-fixture", firmwareIdentity: "folio-nooir-fixture", flashSizeBytes: 0x1000000,
      layoutId: "x4-crosspoint", partitionTableSha256: "a".repeat(64),
      partitions: profile.entries.map((entry) => ({ ...entry, flags: 0 })),
    } as const;
    const scope = { kind: "firmware-partition" as const, range: { flashOffset: 0x9000, partitionLabel: "nvs" }, byteLength: 0x5000 };
    const context = { sessionStorage, device, deviceIdentityToken: "b".repeat(64), scope, acceptTemporaryLocalStorage: true, ttlMs: 60_000 };
    let now = 1_800_000_000_000;
    const vault = createBackupResumeVault({ databaseName, now: () => now });
    const session = await vault.resume(id, context);
    const state = await session.state();
    const bytes = [...await session.readChunk(0)];
    const wrongDeviceRejected = await vault.resume(id, { ...context, deviceIdentityToken: "c".repeat(64) }).then(() => false, () => true);
    sessionStorage.setItem("nooir.backup.resume.tab-session.v1", "d".repeat(32));
    const wrongTabRejected = await vault.resume(id, context).then(() => false, () => true);
    sessionStorage.setItem("nooir.backup.resume.tab-session.v1", tabSessionId);
    now += 60_001;
    const expiredCount = await vault.clearExpired();
    const expiredRejected = await vault.resume(id, context).then(() => false, () => true);
    await vault.close();
    return { state, bytes, wrongDeviceRejected, wrongTabRejected, expiredCount, expiredRejected };
  }, { id: created.id, databaseName: created.databaseName, tabSessionId: created.tabSessionId! });

  expect(resumed.state.completedBytes).toBe(5);
  expect(resumed.bytes).toEqual([11, 22, 33, 44, 55]);
  expect(resumed.wrongDeviceRejected).toBe(true);
  expect(resumed.wrongTabRejected).toBe(true);
  expect(resumed.expiredCount).toBe(1);
  expect(resumed.expiredRejected).toBe(true);
});

test("inspects a synthetic backup locally on mobile and never posts its bytes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const profile = referenceLayouts.find((entry) => entry.id === "x4-crosspoint")!;
  const bytes = new TextEncoder().encode('{"reading":"synthetic"}');
  const backup = await createBackupContainer({
    kind: "personal-data", createdAt: "2026-12-05T00:00:00.000Z", toolVersion: "synthetic-test",
    device: {
      modelId: "x4", identitySource: "read-only-diagnostic", chipName: "ESP32-C3", selectedModelMatchesLayout: true,
      boardRevision: "x4-rev-fixture", firmwareIdentity: "folio-nooir-fixture", flashSizeBytes: 0x1000000,
      layoutId: "x4-crosspoint", partitionTableSha256: "a".repeat(64),
      partitions: profile.entries.map((entry) => ({ ...entry, flags: 0 })),
    },
    segments: [{
      id: "reading-state", name: "Synthetic reading state", contentType: "application/json", byteLength: bytes.byteLength,
      chunks: (async function* () { yield bytes; })(),
    }],
  });
  const posts: string[] = [];
  page.on("request", (request) => { if (request.method() === "POST") posts.push(request.url()); });
  await openInstaller(page);
  await page.locator("#backup-container").setInputFiles({
    name: "synthetic-nooir-backup.nooirbk", mimeType: "application/octet-stream", buffer: Buffer.from(await backup.arrayBuffer()),
  });
  await expect(page.locator(".backup-verification-status")).toContainText("Backup integrity verified in this browser tab");
  await expect(page.getByText("Integrity only · unauthenticated · not restorable")).toBeVisible();
  await expect(page.getByText("Backups may contain credentials or private device data")).toBeVisible();
  expect(posts).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await mkdir(new URL("../docs/screenshots/", import.meta.url), { recursive: true });
  await page.locator(".backup-inspector").screenshot({ path: new URL("../docs/screenshots/device-toolkit-backup-inspector-mobile.png", import.meta.url).pathname, animations: "disabled" });
});

test("mobile backup inspection cancellation accepts no partial verification result", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const profile = referenceLayouts.find((entry) => entry.id === "x4-crosspoint")!;
  const bytes = new Uint8Array(8 * 1024 * 1024).fill(0x5a);
  const backup = await createBackupContainer({
    kind: "personal-data", createdAt: "2026-12-05T00:00:00.000Z", toolVersion: "synthetic-test",
    device: {
      modelId: "x4", identitySource: "read-only-diagnostic", chipName: "ESP32-C3", selectedModelMatchesLayout: true,
      boardRevision: "x4-rev-fixture", firmwareIdentity: "folio-nooir-fixture", flashSizeBytes: 0x1000000,
      layoutId: "x4-crosspoint", partitionTableSha256: "a".repeat(64),
      partitions: profile.entries.map((entry) => ({ ...entry, flags: 0 })),
    },
    segments: [{
      id: "reading-state", name: "Synthetic reading state", contentType: "application/octet-stream", byteLength: bytes.byteLength,
      chunks: (async function* () {
        for (let offset = 0; offset < bytes.byteLength; offset += BACKUP_CHUNK_BYTES) yield bytes.subarray(offset, offset + BACKUP_CHUNK_BYTES);
      })(),
    }],
  });
  await openInstaller(page);
  await page.evaluate(() => {
    const subtle = window.crypto.subtle;
    const original = subtle.digest.bind(subtle);
    Object.defineProperty(subtle, "digest", {
      configurable: true,
      value: async (...args: Parameters<SubtleCrypto["digest"]>) => {
        await new Promise((resolve) => setTimeout(resolve, 25));
        return original(...args);
      },
    });
  });
  await page.locator("#backup-container").setInputFiles({
    name: "synthetic-large-nooir-backup.nooirbk", mimeType: "application/octet-stream", buffer: Buffer.from(await backup.arrayBuffer()),
  });
  await expect(page.locator(".backup-verification-progress")).toContainText("Verified 4 of 32 chunks");
  await page.getByRole("button", { name: "Cancel verification" }).click();
  await expect(page.locator(".backup-verification-status")).toHaveText("Verification canceled; no result was accepted.");
  await expect(page.getByLabel("Verified backup details")).toHaveCount(0);
});

test("backup inspector reports an unsupported local file without accepting details", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const posts: string[] = [];
  page.on("request", (request) => { if (request.method() === "POST") posts.push(request.url()); });
  await openInstaller(page);
  await page.locator("#backup-container").setInputFiles({
    name: "not-a-backup.nooirbk", mimeType: "application/octet-stream", buffer: Buffer.alloc(64, 0x5a),
  });
  await expect(page.locator(".backup-verification-status")).toHaveText("File is not a supported Nooir local backup container.");
  await expect(page.getByLabel("Verified backup details")).toHaveCount(0);
  expect(posts).toEqual([]);
});
