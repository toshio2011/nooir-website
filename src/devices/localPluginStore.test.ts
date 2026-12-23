import { describe, expect, it } from "vitest";
import { isLocalPluginRecord } from "./localPluginStore";

const validPlugin = {
  name: "reader-tool",
  title: "Reader Tool",
  description: "Local browser helper",
  mount: "settings",
  script: "window.CrossPoint.registerPlugin(()=>{});",
  assets: [{ path: "icons/tool.png", mime: "image/png", base64: "aGVsbG8=" }],
};

describe("local CrossPoint plugin storage records", () => {
  it("accepts the bounded plugin shape used by the local host", () => {
    expect(isLocalPluginRecord(validPlugin)).toBe(true);
  });

  it("rejects prototype or path traversal payloads before restoring a saved plugin", () => {
    expect(isLocalPluginRecord({ ...validPlugin, extra: "unexpected" })).toBe(false);
    expect(isLocalPluginRecord({ ...validPlugin, name: "../plugin" })).toBe(false);
    expect(isLocalPluginRecord({ ...validPlugin, assets: [{ ...validPlugin.assets[0], path: "../plugin.js" }] })).toBe(false);
    expect(isLocalPluginRecord({ ...validPlugin, assets: [{ ...validPlugin.assets[0], base64: "not base64!?" }] })).toBe(false);
  });
});
