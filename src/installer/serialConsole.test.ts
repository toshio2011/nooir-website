import { describe, expect, it, vi } from "vitest";
import { appendBoundedSerialText, filterSerialLines, sanitizeSerialText, SERIAL_LOG_MAX_CHARS, SERIAL_MAX_LINE_CHARS, startReadOnlySerialConsole } from "./serialConsole";

describe("read-only serial console", () => {
  it("strips terminal control bytes and redacts common private device fields", () => {
    const result = sanitizeSerialText("\u001b[31mERROR\u001b[0m\nSSID: Home Library\npassword=secret phrase\nIP address: 192.0.2.3\nboot ok\u0000");
    expect(result).toBe("ERROR\n[redacted device detail]\n[redacted device detail]\n[redacted device detail]\nboot ok");
  });

  it("bounds retained text and filters complete lines case-insensitively", () => {
    const bounded = appendBoundedSerialText("old line\n", "ERROR next\n".repeat(20_000));
    expect(bounded.length).toBe(SERIAL_LOG_MAX_CHARS);
    expect(filterSerialLines("boot ok\nERROR flash read failed\nready\n", "error")).toBe("ERROR flash read failed\n");
  });

  it("opens a mocked readable stream, receives sanitized data, and closes without a writer", async () => {
    let stream!: ReadableStreamDefaultController<Uint8Array>;
    const port = {
      open: vi.fn(async () => undefined),
      close: vi.fn(async () => undefined),
      readable: new ReadableStream<Uint8Array>({ start(controller) { stream = controller; } }),
    };
    const output: string[] = [];
    const disconnected = vi.fn();
    const session = await startReadOnlySerialConsole(port, 115_200, {
      onText: (text) => output.push(text),
      onError: vi.fn(),
      onDisconnect: disconnected,
    });
    stream.enqueue(new TextEncoder().encode("BOOT\nserial number: device-123\n"));
    await new Promise((resolve) => setTimeout(resolve, 0));
    await session.close();
    expect(port.open).toHaveBeenCalledWith({ baudRate: 115_200, bufferSize: 65_536 });
    expect(output.join("")).toBe("BOOT\n[redacted device detail]\n");
    expect(port.close).toHaveBeenCalledOnce();
    expect(disconnected).toHaveBeenCalledOnce();
    expect("writable" in port).toBe(false);
  });

  it("rejects unsupported baud rates before opening the port", async () => {
    const port = { open: vi.fn(), close: vi.fn(), readable: null };
    await expect(startReadOnlySerialConsole(port, 9_600, { onText() {}, onError() {}, onDisconnect() {} }))
      .rejects.toThrow(/supported serial baud rate/i);
    expect(port.open).not.toHaveBeenCalled();
  });

  it("holds partial lines until a split secret field can be redacted", async () => {
    let stream!: ReadableStreamDefaultController<Uint8Array>;
    const port = {
      open: vi.fn(async () => undefined), close: vi.fn(async () => undefined),
      readable: new ReadableStream<Uint8Array>({ start(controller) { stream = controller; } }),
    };
    const output: string[] = [];
    const session = await startReadOnlySerialConsole(port, 115_200, {
      onText: (text) => output.push(text), onError() {}, onDisconnect() {},
    });
    stream.enqueue(new TextEncoder().encode("pass"));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(output).toEqual([]);
    stream.enqueue(new TextEncoder().encode("word=secret phrase\nready\n"));
    await new Promise((resolve) => setTimeout(resolve, 0));
    await session.close();
    expect(output.join("")).toBe("[redacted device detail]\nready\n");
  });

  it("omits an overlong line instead of retaining an unbounded or partially sensitive line", async () => {
    let stream!: ReadableStreamDefaultController<Uint8Array>;
    const port = {
      open: vi.fn(async () => undefined), close: vi.fn(async () => undefined),
      readable: new ReadableStream<Uint8Array>({ start(controller) { stream = controller; } }),
    };
    const output: string[] = [];
    const session = await startReadOnlySerialConsole(port, 115_200, {
      onText: (text) => output.push(text), onError() {}, onDisconnect() {},
    });
    stream.enqueue(new TextEncoder().encode(`token=${"x".repeat(SERIAL_MAX_LINE_CHARS)}\nnext\n`));
    await new Promise((resolve) => setTimeout(resolve, 0));
    await session.close();
    expect(output.join("")).toBe("[serial line omitted: exceeds 4096 characters]\nnext\n");
  });
});
