export const SERIAL_LOG_MAX_CHARS = 200_000;
export const SERIAL_BAUD_RATES = [115_200, 74_880, 230_400, 460_800, 921_600] as const;

export type SerialConsolePort = {
  open(options: { baudRate: number; bufferSize: number }): Promise<void>;
  close(): Promise<void>;
  readable?: ReadableStream<Uint8Array> | null;
};

export type SerialConsoleCallbacks = {
  onText(text: string): void;
  onError(message: string): void;
  onDisconnect(): void;
};

const secretLine = /\b(?:ssid|password|passwd|passphrase|psk|token|authorization|credential|api\s+key|private\s+key|serial(?:\s+(?:number|no\.?))?|mac(?:\s+address)?|device\s+id|ip(?:\s+address)?)\b\s*[:=].*$/gim;
const ansiEscape = /\x1b(?:\[[0-?]*[ -/]*[@-~]|\][^\x07]*(?:\x07|\x1b\\))/g;

/** Remove terminal controls and common device/network identifiers before display or export. */
export function sanitizeSerialText(value: string): string {
  return value
    .replace(ansiEscape, "")
    .replace(secretLine, "[redacted device detail]")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
}

export function appendBoundedSerialText(previous: string, next: string): string {
  if (!next) return previous;
  const combined = previous + next;
  return combined.length > SERIAL_LOG_MAX_CHARS ? combined.slice(combined.length - SERIAL_LOG_MAX_CHARS) : combined;
}

export function filterSerialLines(log: string, filter: string): string {
  const needle = filter.trim().toLocaleLowerCase();
  if (!needle) return log;
  return (log.match(/[^\n]*\n|[^\n]+$/g) ?? []).filter((line) => line.toLocaleLowerCase().includes(needle)).join("");
}

export type SerialConsoleSession = { close(): Promise<void>; done: Promise<void> };

/** Open a receive-only serial stream. This module never acquires the writable stream or toggles control lines. */
export async function startReadOnlySerialConsole(
  port: SerialConsolePort,
  baudRate: number,
  callbacks: SerialConsoleCallbacks,
): Promise<SerialConsoleSession> {
  if (!SERIAL_BAUD_RATES.includes(baudRate as (typeof SERIAL_BAUD_RATES)[number])) {
    throw new Error("Choose a supported serial baud rate.");
  }
  await port.open({ baudRate, bufferSize: 65_536 });
  if (!port.readable) {
    await port.close().catch(() => undefined);
    throw new Error("The selected serial port does not expose a readable stream.");
  }

  let reader: ReadableStreamDefaultReader<Uint8Array>;
  try { reader = port.readable.getReader(); }
  catch (error) {
    await port.close().catch(() => undefined);
    throw new Error(error instanceof Error ? `Could not open a read-only serial stream: ${error.message}` : "Could not open a read-only serial stream.");
  }
  const decoder = new TextDecoder();
  let active = true;
  let closed = false;
  const closePort = async () => {
    if (closed) return;
    closed = true;
    await port.close().catch(() => undefined);
  };
  const done = (async () => {
    try {
      while (active) {
        const { value, done: streamDone } = await reader.read();
        if (streamDone) break;
        if (value) callbacks.onText(sanitizeSerialText(decoder.decode(value, { stream: true })));
      }
      const tail = sanitizeSerialText(decoder.decode());
      if (tail) callbacks.onText(tail);
    } catch (error) {
      if (active) callbacks.onError(sanitizeSerialText(error instanceof Error ? error.message : "Serial stream ended unexpectedly."));
    } finally {
      active = false;
      try { reader.releaseLock(); } catch { /* the port may already be disconnected */ }
      await closePort();
      try { callbacks.onDisconnect(); } catch { /* UI callbacks must not hold the port open */ }
    }
  })();

  return {
    done,
    async close() {
      active = false;
      await reader.cancel().catch(() => undefined);
      await done;
      await closePort();
    },
  };
}
