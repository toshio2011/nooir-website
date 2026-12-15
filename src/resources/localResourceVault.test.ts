import { describe, expect, it } from "vitest";
import { MAX_LOCAL_RESOURCE_BYTES, validateLocalResourceImport } from "./localResourceVault";

describe("browser-local resource import checks", () => {
  it("accepts a bounded file and explicit supported device labels", () => {
    expect(() => validateLocalResourceImport(new File(["synthetic"], "fixture.cphyph"), "hyphenation", ["x3", "x4", "x4pro", "x4classic", "picco"]))
      .not.toThrow();
  });

  it("rejects empty/oversized payloads, unknown profiles, duplicate tags and unsafe names", () => {
    expect(() => validateLocalResourceImport(new File([], "empty.yaml"), "translation", ["x3"])).toThrow(/non-empty/i);
    expect(() => validateLocalResourceImport(new File([new Uint8Array(MAX_LOCAL_RESOURCE_BYTES + 1)], "large.zip"), "offline-bundle", ["x3"]))
      .toThrow(/16 MiB/i);
    expect(() => validateLocalResourceImport(new File(["x"], "pack.bin"), "dictionary", ["unknown"])).toThrow(/known device profiles/i);
    expect(() => validateLocalResourceImport(new File(["x"], "pack.zip"), "dictionary", ["x3", "x3"])).toThrow(/known device profiles/i);
    expect(() => validateLocalResourceImport(new File(["x"], "../private.zip"), "dictionary", ["x3"])).toThrow(/filename/i);
  });
});
