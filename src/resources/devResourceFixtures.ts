import type { VerifiedDownloadDescriptor } from "./verifiedDownload";

/** Synthetic transfer fixtures only; none is a device-installable resource package. */
export const devResourceDownloadFixtures: Array<VerifiedDownloadDescriptor & {
  label: string;
  category: string;
  note: string;
}> = [
  {
    id: "translation",
    label: "Language transfer fixture",
    category: "Interface language",
    filename: "translation.fixture",
    url: "tests/fixtures/resource-download-v1/translation.fixture",
    bytes: 82,
    sha256: "cbcba30c8bdcd84bb0ff5dcb13ef212658c3c1b7d0b3a8d849615a9885c15ebc",
    maxBytes: 1024,
    mime: "application/octet-stream",
    note: "Synthetic bytes for download flow testing; not C3 language YAML and not installable.",
  },
  {
    id: "hyphenation",
    label: "Hyphenation transfer fixture",
    category: "Hyphenation",
    filename: "hyphenation.fixture",
    url: "tests/fixtures/resource-download-v1/hyphenation.fixture",
    bytes: 70,
    sha256: "73c218f9f5171fde70f77721b5aa98324f23e4f3e2667d943e286501c2d0652d",
    maxBytes: 1024,
    mime: "application/octet-stream",
    note: "Synthetic bytes for download flow testing; not CPHY and not installable.",
  },
  {
    id: "font",
    label: "Font transfer fixture",
    category: "Font pack",
    filename: "font.fixture",
    url: "tests/fixtures/resource-download-v1/font.fixture",
    bytes: 72,
    sha256: "e391c36d7380c9605fe4c702417a1e999122770a553e6144f35f2e545fbfc19b",
    maxBytes: 1024,
    mime: "application/octet-stream",
    note: "Synthetic bytes for download flow testing; not CPFONT and not installable.",
  },
  {
    id: "dictionary",
    label: "Dictionary transfer fixture",
    category: "Dictionary",
    filename: "dictionary.fixture.zip",
    url: "tests/fixtures/resource-download-v1/dictionary.fixture.zip",
    bytes: 437,
    sha256: "eb6b37b09ce502633c897a81fa910b9292086a01172b0e9a832bfd6d7cc4c446",
    maxBytes: 4096,
    mime: "application/zip",
    note: "Synthetic archive; it contains no StarDict entries and cannot be installed.",
  },
  {
    id: "offline-bundle",
    label: "Incomplete offline bundle fixture",
    category: "Offline ZIP",
    filename: "offline-bundle.fixture.zip",
    url: "tests/fixtures/resource-download-v1/offline-bundle.fixture.zip",
    bytes: 397,
    sha256: "9b43cf960ef65080973e40e889ac5e474858c1949c8f0b975042875468c237d5",
    maxBytes: 4096,
    mime: "application/zip",
    note: "Synthetic archive metadata declares complete:false; not a real resource bundle and not installable.",
  },
];
