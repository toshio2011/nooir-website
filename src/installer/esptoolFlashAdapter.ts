import { ESPLoader } from "esptool-js";
import type { FlashAdapter, ApprovedInstallPlan } from "./firmwareImage";

/**
 * Real esptool-js transport adapter for an already approved plan.
 * There are intentionally no approved public plans yet. eraseAll stays false
 * on every call, and post-write readback is performed by the calling verifier.
 */
export class EsptoolFlashAdapter implements FlashAdapter {
  constructor(private readonly loader: ESPLoader, private readonly plan: ApprovedInstallPlan) {}

  async writeFlash(address: number, bytes: Uint8Array, onProgress: (written: number, total: number) => void): Promise<void> {
    const safeBytes = new Uint8Array(bytes.length);
    safeBytes.set(bytes);
    await this.loader.writeFlash({
      fileArray: [{ address, data: safeBytes }],
      flashMode: this.plan.flashMode,
      flashFreq: this.plan.flashFreq,
      flashSize: this.plan.flashSize,
      eraseAll: false,
      compress: false,
      reportProgress: (_fileIndex, written, total) => onProgress(written, total),
    });
  }

  async readFlash(address: number, length: number, onProgress: (read: number, total: number) => void): Promise<Uint8Array> {
    return this.loader.readFlash(address, length, (_packet, read, total) => onProgress(read, total));
  }

  async writeBootSelector(offset: number, bytes: Uint8Array): Promise<void> {
    const safeBytes = new Uint8Array(bytes.length);
    safeBytes.set(bytes);
    await this.loader.writeFlash({
      fileArray: [{ address: offset, data: safeBytes }],
      flashMode: this.plan.flashMode,
      flashFreq: this.plan.flashFreq,
      flashSize: this.plan.flashSize,
      eraseAll: false,
      compress: false,
    });
  }

  async reset(): Promise<void> {
    await this.loader.after("hard_reset");
  }
}
