export function parseJsonNoDuplicateKeys(text: string): unknown {
  const objects: Array<Set<string> | null> = [];
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (ch === "{") { objects.push(new Set()); continue; }
    if (ch === "[") { objects.push(null); continue; }
    if (ch === "}" || ch === "]") { objects.pop(); continue; }
    if (ch !== '"') continue;
    const start = i;
    i += 1;
    while (i < text.length) {
      if (text[i] === "\\") { i += 2; continue; }
      if (text[i] === '"') break;
      i += 1;
    }
    if (i >= text.length) break; // JSON.parse reports malformed strings.
    const after = text.slice(i + 1).match(/^\s*:/);
    const keys = objects.at(-1);
    if (!after || !keys) continue;
    const key = JSON.parse(text.slice(start, i + 1)) as string;
    if (keys.has(key)) throw new Error("JSON repeats an object field.");
    keys.add(key);
  }
  const value = JSON.parse(text) as unknown;
  canonicalJson(value);
  return value;
}

function assertWellFormedUnicode(text: string): void {
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(index + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) throw new Error("Canonical JSON rejects unpaired Unicode surrogates.");
      index += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      throw new Error("Canonical JSON rejects unpaired Unicode surrogates.");
    }
  }
}

/** Canonical UTF-8 JSON text used for durable local request/response identity. */
export function canonicalJson(value: unknown): string {
  const active = new WeakSet<object>();

  const visit = (current: unknown): string => {
    if (current === null) return "null";
    if (typeof current === "string") { assertWellFormedUnicode(current); return JSON.stringify(current); }
    if (typeof current === "boolean") return JSON.stringify(current);
    if (typeof current === "number") {
      if (!Number.isFinite(current)) throw new Error("Canonical JSON rejects non-finite numbers.");
      return JSON.stringify(current);
    }
    if (typeof current !== "object") throw new Error("Canonical JSON accepts only JSON values.");
    if (active.has(current)) throw new Error("Canonical JSON rejects circular values.");
    active.add(current);
    try {
      if (Array.isArray(current)) {
        if (Object.getPrototypeOf(current) !== Array.prototype || Object.getOwnPropertySymbols(current).length) {
          throw new Error("Canonical JSON rejects customized arrays.");
        }
        const keys = Reflect.ownKeys(current);
        if (keys.some((key) => key !== "length" &&
          (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= current.length))) {
          throw new Error("Canonical JSON rejects extra array properties.");
        }
        for (let index = 0; index < current.length; index += 1) {
          const descriptor = Object.getOwnPropertyDescriptor(current, String(index));
          if (!descriptor) throw new Error("Canonical JSON rejects sparse arrays.");
          if (!("value" in descriptor) || !descriptor.enumerable) throw new Error("Canonical JSON rejects array accessors or hidden values.");
        }
        return `[${current.map(visit).join(",")}]`;
      }

      const prototype = Object.getPrototypeOf(current);
      if (prototype !== Object.prototype && prototype !== null) throw new Error("Canonical JSON rejects non-plain objects.");
      if (Object.getOwnPropertySymbols(current).length) throw new Error("Canonical JSON rejects symbol properties.");
      const record = current as Record<string, unknown>;
      const keys = Object.keys(record);
      if (Reflect.ownKeys(record).length !== keys.length) throw new Error("Canonical JSON rejects non-enumerable properties.");
      const properties = keys.sort().map((key) => {
        assertWellFormedUnicode(key);
        const descriptor = Object.getOwnPropertyDescriptor(record, key);
        if (!descriptor || !("value" in descriptor)) throw new Error("Canonical JSON rejects accessor properties.");
        return `${JSON.stringify(key)}:${visit(descriptor.value)}`;
      });
      return `{${properties.join(",")}}`;
    } finally {
      active.delete(current);
    }
  };

  return visit(value);
}
