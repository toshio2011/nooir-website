import { describe, expect, it, vi } from "vitest";
import { sha256Hex } from "../installer/manifest";
import { fetchVerifiedDownload, type VerifiedDownloadDescriptor } from "./verifiedDownload";

const baseUrl = "https://nooir.example/";
const payload = new TextEncoder().encode("synthetic resource bytes");

async function descriptor(overrides: Partial<VerifiedDownloadDescriptor> = {}): Promise<VerifiedDownloadDescriptor> {
  return {
    id: "offline-bundle",
    filename: "bundle.fixture.zip",
    url: "/tests/fixtures/bundle.fixture.zip",
    bytes: payload.byteLength,
    sha256: await sha256Hex(payload),
    maxBytes: 1024,
    mime: "application/zip",
    ...overrides,
  };
}

function response(chunks: Uint8Array[], status = 200): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) { for (const chunk of chunks) controller.enqueue(chunk); controller.close(); },
  });
  return new Response(body, { status });
}

describe("verified same-origin resource downloads", () => {
  it("streams, reports bounded progress, and returns bytes only after size/hash verification", async () => {
    const progress: number[] = [];
    const result = await fetchVerifiedDownload(await descriptor(), {
      baseUrl,
      fetcher: vi.fn(async () => response([payload.slice(0, 8), payload.slice(8)])),
      onProgress: ({ loaded }) => progress.push(loaded),
    });
    expect(result).toEqual(payload);
    expect(progress.at(-1)).toBe(payload.byteLength);
  });

  it("rejects cross-origin requests before calling fetch", async () => {
    const fetcher = vi.fn();
    await expect(fetchVerifiedDownload(await descriptor({ url: "https://other.example/resource.bin" }), { baseUrl, fetcher }))
      .rejects.toThrow(/same-origin/i);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects bad metadata and enforces the caller's memory ceiling", async () => {
    await expect(fetchVerifiedDownload(await descriptor({ bytes: 2048 }), { baseUrl, fetcher: vi.fn() }))
      .rejects.toThrow(/size limit/i);
    await expect(fetchVerifiedDownload(await descriptor({ filename: "../unsafe.zip" }), { baseUrl, fetcher: vi.fn() }))
      .rejects.toThrow(/metadata/i);
  });

  it("rejects a streamed response that is longer or shorter than the declared package", async () => {
    await expect(fetchVerifiedDownload(await descriptor({ bytes: 4, sha256: "0".repeat(64) }), {
      baseUrl, fetcher: vi.fn(async () => response([new Uint8Array(5)])),
    })).rejects.toThrow(/exceeds the expected/i);
    await expect(fetchVerifiedDownload(await descriptor(), {
      baseUrl, fetcher: vi.fn(async () => response([payload.slice(0, 4)])),
    })).rejects.toThrow(/size mismatch/i);
  });

  it("rejects same-size corruption and does not return unverified bytes", async () => {
    const corrupted = payload.slice(); corrupted[0] ^= 1;
    await expect(fetchVerifiedDownload(await descriptor(), {
      baseUrl, fetcher: vi.fn(async () => response([corrupted])),
    })).rejects.toThrow(/SHA-256 mismatch/i);
  });

  it("honors cancellation during a streamed response", async () => {
    const controller = new AbortController();
    let cancelObserved = false;
    const body = new ReadableStream<Uint8Array>({
      start(stream) { stream.enqueue(payload.slice(0, 2)); },
      cancel() { cancelObserved = true; },
    });
    const pending = fetchVerifiedDownload(await descriptor(), {
      baseUrl,
      signal: controller.signal,
      fetcher: vi.fn(async () => new Response(body)),
    });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(cancelObserved).toBe(true);
  });
});
