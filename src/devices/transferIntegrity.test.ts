import { describe, expect, it } from "vitest";
import { calculateTransferIntegrity, TRANSFER_HASH_CHUNK_BYTES, verifyTransferIntegrity } from "./transferIntegrity";

describe("local transfer payload integrity", () => {
  it("hashes and rechecks large synthetic files in bounded chunks", async () => {
    const bytes = new Uint8Array(TRANSFER_HASH_CHUNK_BYTES * 2 + 19);
    for (let index = 0; index < bytes.length; index += 1) bytes[index] = index % 251;
    const blob = new Blob([bytes]);
    const progress: number[] = [];
    const integrity = await calculateTransferIntegrity(blob, { onProgress: (complete) => progress.push(complete) });
    expect(integrity).toMatchObject({ algorithm: "SHA-256", chunkBytes: TRANSFER_HASH_CHUNK_BYTES, sizeBytes: bytes.length, scope: "each-local-payload-chunk" });
    expect(integrity.chunkHashes).toHaveLength(3);
    expect(progress).toEqual([TRANSFER_HASH_CHUNK_BYTES, TRANSFER_HASH_CHUNK_BYTES * 2, bytes.length]);
    await expect(verifyTransferIntegrity(blob, integrity)).resolves.toBeUndefined();
  });

  it("rejects changed bytes and a different file size", async () => {
    const integrity = await calculateTransferIntegrity(new Blob(["synthetic converted output"]));
    await expect(verifyTransferIntegrity(new Blob(["synthetic converted outpuX"]), integrity)).rejects.toThrow(/checksum failed/);
    await expect(verifyTransferIntegrity(new Blob(["short"]), integrity)).rejects.toThrow(/metadata is invalid/);
  });

  it("cancels between bounded chunks and handles empty files explicitly", async () => {
    const controller = new AbortController();
    const large = new Blob([new Uint8Array(TRANSFER_HASH_CHUNK_BYTES * 2)]);
    await expect(calculateTransferIntegrity(large, { signal: controller.signal, onProgress: () => controller.abort() }))
      .rejects.toThrow(/canceled/);
    const empty = await calculateTransferIntegrity(new Blob());
    expect(empty.chunkHashes).toEqual([]);
    await expect(verifyTransferIntegrity(new Blob(), empty)).resolves.toBeUndefined();
  });
});
