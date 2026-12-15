import { describe, expect, it } from "vitest";
import { readBoundedUtf8 } from "./readBoundedUtf8";

describe("bounded UTF-8 catalog reader", () => {
  it("reads the byte limit exactly and decodes UTF-8 strictly", async () => {
    expect(await readBoundedUtf8(new Response("Nooir 📖"), 10, "Catalog")).toBe("Nooir 📖");
    await expect(readBoundedUtf8(new Response(new Uint8Array([0xff])), 4, "Catalog")).rejects.toThrow(/valid UTF-8/);
  });

  it("rejects oversized declared and streamed bodies before accepting data", async () => {
    await expect(readBoundedUtf8(new Response("12345"), 4, "Catalog")).rejects.toThrow(/4 byte limit/);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) { controller.enqueue(new Uint8Array([49, 50])); controller.enqueue(new Uint8Array([51, 52, 53])); controller.close(); },
    });
    await expect(readBoundedUtf8(new Response(stream), 4, "Catalog")).rejects.toThrow(/4 byte limit/);
  });
});
