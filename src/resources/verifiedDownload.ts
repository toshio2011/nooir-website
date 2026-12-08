import { sha256Hex } from "../installer/manifest";

export type VerifiedDownloadDescriptor = {
  id: string;
  filename: string;
  url: string;
  bytes: number;
  sha256: string;
  maxBytes: number;
  mime: string;
};

export type DownloadProgress = { loaded: number; total: number };

/** Fetch a same-origin resource into a bounded buffer and verify it before saving. */
export async function fetchVerifiedDownload(
  descriptor: VerifiedDownloadDescriptor,
  options: {
    baseUrl: string;
    signal?: AbortSignal;
    fetcher?: typeof fetch;
    onProgress?: (progress: DownloadProgress) => void;
  },
): Promise<Uint8Array> {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(descriptor.id) ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(descriptor.filename) ||
      !Number.isSafeInteger(descriptor.bytes) || descriptor.bytes < 1 ||
      !Number.isSafeInteger(descriptor.maxBytes) || descriptor.maxBytes < 1 || descriptor.bytes > descriptor.maxBytes ||
      !/^[a-f0-9]{64}$/.test(descriptor.sha256)) {
    throw new Error("Resource download metadata is invalid or exceeds its size limit.");
  }

  const base = new URL(options.baseUrl);
  const url = new URL(descriptor.url, base);
  if (url.origin !== base.origin || url.username || url.password || url.search || url.hash) {
    throw new Error("Resource downloads must use a clean same-origin URL.");
  }

  const fetcher = options.fetcher ?? fetch;
  const response = await fetcher(url, {
    credentials: "omit",
    cache: "no-store",
    redirect: "error",
    signal: options.signal,
  });
  if (!response.ok) throw new Error(`Resource download failed (${response.status}).`);
  if (!response.body) throw new Error("This browser cannot stream resource downloads safely.");
  if (options.signal?.aborted) {
    await response.body.cancel();
    throw new DOMException("Resource download cancelled.", "AbortError");
  }

  const bytes = new Uint8Array(descriptor.bytes);
  const reader = response.body.getReader();
  const cancelRead = () => { void reader.cancel(); };
  options.signal?.addEventListener("abort", cancelRead, { once: true });
  if (options.signal?.aborted) {
    options.signal.removeEventListener("abort", cancelRead);
    await reader.cancel();
    reader.releaseLock();
    throw new DOMException("Resource download cancelled.", "AbortError");
  }
  let loaded = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (options.signal?.aborted) throw new DOMException("Resource download cancelled.", "AbortError");
      if (done) break;
      if (loaded + value.byteLength > descriptor.bytes) {
        await reader.cancel();
        throw new Error(`Resource size exceeds the expected ${descriptor.bytes.toLocaleString()} bytes.`);
      }
      bytes.set(value, loaded);
      loaded += value.byteLength;
      options.onProgress?.({ loaded, total: descriptor.bytes });
    }
  } finally {
    options.signal?.removeEventListener("abort", cancelRead);
    reader.releaseLock();
  }

  if (loaded !== descriptor.bytes) {
    throw new Error(`Resource size mismatch: expected ${descriptor.bytes.toLocaleString()} bytes, received ${loaded.toLocaleString()}.`);
  }
  const digest = await sha256Hex(bytes);
  if (digest !== descriptor.sha256) throw new Error(`Resource SHA-256 mismatch (${digest}).`);
  return bytes;
}

export function saveVerifiedDownload(bytes: Uint8Array, filename: string, mime: string): void {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  const blob = new Blob([buffer], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
