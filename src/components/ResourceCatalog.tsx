import { useEffect, useState } from "react";
import { sha256Hex } from "../installer/manifest";
import { loadResourceCatalog, type NooirResource, type ResourceCatalog, type ResourceCategory } from "../resources/catalog";

const categories: Array<{ id: ResourceCategory; title: string; description: string }> = [
  { id: "language", title: "Interface languages", description: "Reader interface translations published for compatible Folio Nooir versions." },
  { id: "hyphenation", title: "Hyphenation", description: "Language-specific hyphenation data for line breaking on the reader." },
  { id: "font", title: "Fonts", description: "Font packs with device and firmware compatibility supplied by C3." },
  { id: "offline-bundle", title: "Offline bundles", description: "Complete resource ZIPs for devices that need offline setup." },
];

function resourceHref(resource: NooirResource): string {
  const base = new URL(import.meta.env.BASE_URL, globalThis.location.origin);
  const root = new URL("resources/", base);
  return new URL(`packs/${resource.assetPath}`, root).toString();
}

export default function ResourceCatalog() {
  const [catalog, setCatalog] = useState<ResourceCatalog | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [verification, setVerification] = useState<Record<string, { ok: boolean; message: string }>>({});

  useEffect(() => {
    let live = true;
    loadResourceCatalog().then((result) => { if (live) setCatalog(result); })
      .catch((reason: unknown) => { if (live) setError(reason instanceof Error ? reason.message : "Resource catalog is unavailable."); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);

  async function verifySavedFile(resource: NooirResource, file: File | undefined) {
    const key = `${resource.id}@${resource.version}`;
    setVerification((state) => { const next = { ...state }; delete next[key]; return next; });
    if (!file) return;
    try {
      const expectedName = resource.assetPath.split("/").pop()!;
      if (file.name !== expectedName) throw new Error(`Choose ${expectedName}.`);
      if (file.size !== resource.size) throw new Error(`Size mismatch: expected ${resource.size.toLocaleString()} bytes.`);
      const digest = await sha256Hex(new Uint8Array(await file.arrayBuffer()));
      if (digest !== resource.sha256) throw new Error(`SHA-256 mismatch (${digest}). Do not install this file.`);
      setVerification((state) => ({ ...state, [key]: { ok: true, message: "Exact filename, size and SHA-256 match the versioned catalog." } }));
    } catch (reason) {
      setVerification((state) => ({ ...state, [key]: { ok: false, message: reason instanceof Error ? reason.message : "Could not verify the resource file." } }));
    }
  }

  const resources = catalog?.resources ?? [];
  return <div className="resource-catalog" aria-live="polite">
    <div className="resource-catalog-meta">
      <span>Catalog version {catalog?.catalogVersion ?? "—"}</span>
      <span>{catalog ? `Published ${new Date(catalog.publishedAt).toLocaleDateString()}` : "HTTPS catalog endpoint prepared"}</span>
      <code>/resources/catalog.v1.json</code>
    </div>
    {loading && <p className="quiet" role="status">Loading the versioned resource catalog…</p>}
    {error && <div className="notice notice-muted" role="status"><strong>Resource catalog is not available yet.</strong><span>{error}</span></div>}
    <div className="resource-grid">
      {categories.map((category) => {
        const items = resources.filter((resource) => resource.category === category.id);
        return <article className="resource-card" key={category.id}>
          <span className="resource-category">NOOIR RESOURCE</span>
          <h3>{category.title}</h3>
          <p>{category.description}</p>
          {items.length === 0 ? <span className="resource-pending">Awaiting C3 format and compatibility contract</span> : <div className="resource-pack-list">
            {items.map((resource) => {
              const key = `${resource.id}@${resource.version}`;
              const result = verification[key];
              const href = resourceHref(resource);
              return <details className="resource-pack" key={key}>
                <summary>{resource.title} · v{resource.version}</summary>
                <p>Compatible devices: {resource.compatibleDeviceIds.join(", ") || "All devices specified by C3"}</p>
                <p>Firmware: {resource.compatibleFirmware.join(", ") || "Not specified"}</p>
                <p>Size: {resource.size.toLocaleString()} bytes · SHA-256: <code>{resource.sha256}</code></p>
                <p>License: {resource.license}</p>
                <ol>{resource.instructions.map((line, index) => <li key={index}>{line}</li>)}</ol>
                <a className="button button-secondary full-width" href={href} download={resource.assetPath.split("/").pop()} target="_blank" rel="noreferrer">Manual download</a>
                <label className="button button-quiet file-button full-width">Verify saved resource<input type="file" onChange={(event) => { void verifySavedFile(resource, event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
                {result && <p className={result.ok ? "manual-verify-result is-valid" : "manual-verify-result is-warn"} role="status">{result.message}</p>}
              </details>;
            })}
          </div>}
        </article>;
      })}
    </div>
    {catalog && resources.length === 0 && <div className="notice notice-muted resource-contract-note">
      <strong>The HTTPS catalog route is prepared; no resource packs are published.</strong>
      <span>C3 still owns pack formats, generation, device and firmware compatibility, checksums and installation requirements. No pack file or CrossInk catalog is copied here. Distribution stays disabled until C3 supplies and accepts that contract.</span>
    </div>}
  </div>;
}
