export const TRANSFER_HASH_CHUNK_BYTES = 256 * 1024;
const SHA256_HEX = /^[a-f0-9]{64}$/;

export type TransferIntegrity = {
  algorithm: "SHA-256";
  chunkBytes: number;
  sizeBytes: number;
  chunkHashes: string[];
  scope: "each-local-payload-chunk";
};

function abort(signal?: AbortSignal): void {
  if (signal?.aborted) throw new Error("Transfer file verification canceled.");
}

/** Hash one local file a bounded chunk at a time. Hashes provide integrity metadata, not source authenticity. */
export async function calculateTransferIntegrity(
  blob: Blob,
  options: { signal?: AbortSignal; onProgress?: (complete: number, total: number) => void } = {},
  cryptoProvider: Crypto = globalThis.crypto,
): Promise<TransferIntegrity> {
  if (!(blob instanceof Blob) || !Number.isSafeInteger(blob.size) || blob.size < 0 || blob.size > 512 * 1024 * 1024) {
    throw new Error("Transfer source exceeds the 512 MiB local verification limit.");
  }
  const chunkHashes: string[] = [];
  for (let offset = 0; offset < blob.size; offset += TRANSFER_HASH_CHUNK_BYTES) {
    abort(options.signal);
    const bytes = new Uint8Array(await blob.slice(offset, Math.min(offset + TRANSFER_HASH_CHUNK_BYTES, blob.size)).arrayBuffer());
    const digest = new Uint8Array(await cryptoProvider.subtle.digest("SHA-256", bytes));
    chunkHashes.push(Array.from(digest, (value) => value.toString(16).padStart(2, "0")).join(""));
    options.onProgress?.(Math.min(blob.size, offset + bytes.byteLength), blob.size);
  }
  abort(options.signal);
  return { algorithm: "SHA-256", chunkBytes: TRANSFER_HASH_CHUNK_BYTES, sizeBytes: blob.size, chunkHashes, scope: "each-local-payload-chunk" };
}

/** Re-read a Blob and reject size, layout or per-chunk content changes before a future transport uses it. */
export async function verifyTransferIntegrity(
  blob: Blob,
  integrity: TransferIntegrity,
  options: { signal?: AbortSignal; onProgress?: (complete: number, total: number) => void } = {},
  cryptoProvider: Crypto = globalThis.crypto,
): Promise<void> {
  const expectedChunks = Math.ceil(integrity.sizeBytes / TRANSFER_HASH_CHUNK_BYTES);
  if (integrity.algorithm !== "SHA-256" || integrity.scope !== "each-local-payload-chunk" ||
      integrity.chunkBytes !== TRANSFER_HASH_CHUNK_BYTES || blob.size !== integrity.sizeBytes ||
      integrity.chunkHashes.length !== expectedChunks || integrity.chunkHashes.some((hash) => !SHA256_HEX.test(hash))) {
    throw new Error("Transfer file verification metadata is invalid or does not match the file size.");
  }
  for (let index = 0; index < integrity.chunkHashes.length; index++) {
    abort(options.signal);
    const offset = index * TRANSFER_HASH_CHUNK_BYTES;
    const bytes = new Uint8Array(await blob.slice(offset, Math.min(offset + TRANSFER_HASH_CHUNK_BYTES, blob.size)).arrayBuffer());
    const digest = new Uint8Array(await cryptoProvider.subtle.digest("SHA-256", bytes));
    const hash = Array.from(digest, (value) => value.toString(16).padStart(2, "0")).join("");
    if (hash !== integrity.chunkHashes[index]) throw new Error(`Transfer file checksum failed at byte ${offset}.`);
    options.onProgress?.(Math.min(blob.size, offset + bytes.byteLength), blob.size);
  }
  abort(options.signal);
}
