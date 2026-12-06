import { zipSync } from "fflate";

export const multiSpineSourcePages = [
  { name: "OPS/images/blue.bmp", width: 3, height: 8 },
  { name: "OPS/images/red.bmp", width: 3, height: 5 },
  { name: "OPS/images/green.bmp", width: 2, height: 7 },
  { name: "OPS/images/yellow.bmp", width: 5, height: 9 },
] as const;

export const multiSpineOutputGray = [0, 85, 170, 170, 170, 255] as const;

export function makeSolidBmp(width: number, height: number, red: number, green: number, blue: number): Uint8Array {
  const rowBytes = Math.ceil(width * 3 / 4) * 4;
  const pixelBytes = rowBytes * height;
  const bmp = new Uint8Array(54 + pixelBytes);
  const view = new DataView(bmp.buffer);
  bmp.set([0x42, 0x4d]);
  view.setUint32(2, bmp.length, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixelBytes, true);
  for (let y = 0; y < height; y++) {
    const row = 54 + y * rowBytes;
    for (let x = 0; x < width; x++) {
      const pixel = row + x * 3;
      bmp[pixel] = blue;
      bmp[pixel + 1] = green;
      bmp[pixel + 2] = red;
    }
  }
  return bmp;
}

export function makeMultiSpineIrregularEpub(): Uint8Array {
  const chapter = (images: string[]) => new TextEncoder().encode(
    `<html xmlns="http://www.w3.org/1999/xhtml"><body>${images.map((name) => `<img src="../images/${name}" alt=""/>`).join("")}</body></html>`,
  );
  return zipSync({
    mimetype: [new TextEncoder().encode("application/epub+zip"), { level: 0 }],
    "META-INF/container.xml": new TextEncoder().encode("<container xmlns='urn:oasis:names:tc:opendocument:xmlns:container'><rootfiles><rootfile full-path='OPS/book.opf'/></rootfiles></container>"),
    "OPS/book.opf": new TextEncoder().encode("<package xmlns='http://www.idpf.org/2007/opf'><metadata xmlns:dc='http://purl.org/dc/elements/1.1/'><dc:title>Fixture Collection</dc:title><dc:creator>Fixture Author</dc:creator><dc:description>Synthetic metadata only</dc:description><dc:language>fi</dc:language><dc:publisher>Fixture Press</dc:publisher><dc:rights>Synthetic rights</dc:rights><dc:subject>Adventure</dc:subject><dc:subject>Drama</dc:subject></metadata><manifest><item id='yellow' href='images/yellow.bmp' media-type='image/bmp'/><item id='chapter-a' href='text/chapter-a.xhtml' media-type='application/xhtml+xml'/><item id='red' href='images/red.bmp' media-type='image/bmp'/><item id='chapter-b' href='text/chapter-b.xhtml' media-type='application/xhtml+xml'/><item id='blue' href='images/blue.bmp' media-type='image/bmp'/><item id='green' href='images/green.bmp' media-type='image/bmp'/><item id='chapter-c' href='text/chapter-c.xhtml' media-type='application/xhtml+xml'/></manifest><spine><itemref idref='chapter-b'/><itemref idref='chapter-a'/><itemref idref='chapter-c'/></spine></package>"),
    "OPS/text/chapter-a.xhtml": chapter(["red.bmp", "green.bmp"]),
    "OPS/text/chapter-b.xhtml": chapter(["blue.bmp"]),
    "OPS/text/chapter-c.xhtml": chapter(["yellow.bmp"]),
    "OPS/images/red.bmp": makeSolidBmp(3, 5, 255, 0, 0),
    "OPS/images/green.bmp": makeSolidBmp(2, 7, 0, 255, 0),
    "OPS/images/blue.bmp": makeSolidBmp(3, 8, 0, 0, 255),
    "OPS/images/yellow.bmp": makeSolidBmp(5, 9, 255, 255, 0),
  });
}

export function makeChapteredCbzArchive(): Uint8Array {
  return zipSync({
    "chapter-b/001_green.bmp": makeSolidBmp(10, 5, 0, 255, 0),
    "cover.png": makeSolidBmp(5, 9, 255, 255, 255),
    "chapter-a/001_red-long.bmp": makeSolidBmp(2, 7, 255, 0, 0),
    "chapter-a/002_red.bmp": makeSolidBmp(3, 5, 255, 0, 0),
    "001_blue.bmp": makeSolidBmp(3, 8, 0, 0, 255),
  });
}
