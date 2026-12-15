/** Canonical UTF-8 JSON text used for durable local request/response identity. */
export function canonicalJson(value: unknown): string {
  const active = new WeakSet<object>();

  const visit = (current: unknown): string => {
    if (current === null) return "null";
    if (typeof current === "string" || typeof current === "boolean") return JSON.stringify(current);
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
