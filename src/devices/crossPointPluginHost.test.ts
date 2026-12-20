import { describe, expect, it } from "vitest";
import { discoverCrossPointPlugins } from "./crossPointPluginHost";

function file(path: string, content: string, type = "text/plain"): File {
  const value = new File([content], path.split("/").at(-1)!, { type });
  Object.defineProperty(value, "webkitRelativePath", { value: path });
  return value;
}

describe("CrossPoint web plugin discovery", () => {
  it("discovers root layouts, metadata, and local plugin assets using upstream root precedence", async () => {
    const plugin = await discoverCrossPointPlugins([
      file("sd/.plugins/reader/manifest.json", '{"title":"Lower priority"}', "application/json"),
      file("sd/.crosspoint/plugins/reader/manifest.json", '{"title":"Reader helper","mount":"settings"}', "application/json"),
      file("sd/.crosspoint/plugins/reader/plugin.js", "window.CrossPoint.registerPlugin(() => {});", "text/javascript"),
      file("sd/.crosspoint/plugins/reader/icons/book.svg", "<svg/>", "image/svg+xml"),
    ]);
    expect(plugin).toHaveLength(1);
    expect(plugin[0]).toMatchObject({ name: "reader", title: "Reader helper", mount: "settings", script: "window.CrossPoint.registerPlugin(() => {});" });
    expect(plugin[0]?.assets[0]).toMatchObject({ path: "icons/book.svg", mime: "image/svg+xml" });
    expect(atob(plugin[0]!.assets[0]!.base64)).toBe("<svg/>");
  });

  it("supports an iPhone-style flat multi-file selection and quarantines installing packages", async () => {
    const local = await discoverCrossPointPlugins([file("plugin.js", "window.CrossPoint.registerPlugin(() => {});"), file("cover.png", "image bytes", "image/png")]);
    expect(local).toMatchObject([{ name: "local-plugin", assets: [{ path: "cover.png" }] }]);
    const quarantined = await discoverCrossPointPlugins([
      file("sd/plugins/pending/plugin.js", "window.CrossPoint.registerPlugin(() => {});"),
      file("sd/plugins/pending/.installing", "pending"),
    ]);
    expect(quarantined).toEqual([]);
  });

  it("rejects malformed manifest fields and enforces bounded package discovery", async () => {
    await expect(discoverCrossPointPlugins([
      file("sd/plugins/helper/plugin.js", "window.CrossPoint.registerPlugin(() => {});"),
      file("sd/plugins/helper/manifest.json", '{"title":"<script>","title":"duplicate"}', "application/json"),
    ])).rejects.toThrow(/repeats an object field/i);
    await expect(discoverCrossPointPlugins([file("sd/plugins/helper/plugin.js", "x".repeat(1024 * 1024 + 1), "text/javascript")])).rejects.toThrow(/limit/i);
  });
});
