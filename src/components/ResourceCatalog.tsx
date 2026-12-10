import { lazy, Suspense, useEffect, useState } from "react";
import { sha256Hex } from "../installer/manifest";
import { loadResourceCatalog, resourceAssetUrl, type ResourceCatalog, type ResourceEntry } from "../resources/catalog";
import { lexendDecaCoverage } from "../resources/fontCandidateMetadata";
import VerifiedResourceDownload from "./VerifiedResourceDownload";

type Catalogs = { hyphenation: ResourceCatalog | null; finnish: ResourceCatalog | null };
type Verification = { ok: boolean; message: string };
const DevelopmentResourceFixtures = import.meta.env.DEV
  ? lazy(() => import("./DevelopmentResourceFixtures"))
  : null;

const resourceRoot = () => new URL("resources/", new URL(import.meta.env.BASE_URL, globalThis.location.origin)).toString();
const identity = (kind: string, catalog: ResourceCatalog, entry: ResourceEntry) => `${kind}:${catalog.revision}:${entry.code}`;
// Production listings require an accepted and verified signed distribution catalog.
// The current C3 candidate is unsigned development output, so this gate stays closed.
const PRODUCTION_RESOURCE_CATALOG_ACCEPTED = false;

function ResourceEntryCard({ kind, catalog, entry, verification, onVerify }: {
  kind: "hyphenation" | "translation";
  catalog: ResourceCatalog;
  entry: ResourceEntry;
  verification: Verification | undefined;
  onVerify: (file: File | undefined) => void;
}) {
  const href = resourceAssetUrl(entry, resourceRoot());
  const filename = entry.assetPath.split("/").pop()!;
  const installPath = kind === "translation"
    ? `/.crossink/languages/${entry.code.toLowerCase()}.yaml`
    : `/.crossink/hyphenation/hyph-${entry.code}.cphyph`;
  return <details className="resource-pack">
    <summary>{entry.name ?? entry.code} · {entry.code}</summary>
    <p>C3 {kind} format {catalog.format} · {catalog.channel.toUpperCase()} · revision <code>{catalog.revision}</code></p>
    {catalog.source && <p>Source template <code>{catalog.source}</code> · ordered keyset <code>{catalog.keyset}</code></p>}
    <p>Device compatibility follows this firmware’s language schema. C3 capability requirement: {catalog.requires}.</p>
    <p>Size: {entry.bytes.toLocaleString()} bytes · SHA-256: <code>{entry.sha256}</code></p>
    {entry.previous && <p>Previous package SHA-256: <code>{entry.previous}</code></p>}
    <p>Copy the file to <code>{installPath}</code>. The reader validates the package before publishing it to the active resource store.</p>
    <VerifiedResourceDownload descriptor={{ id: `c3-${kind}`, filename, url: href, bytes: entry.bytes, sha256: entry.sha256, maxBytes: 262144, mime: "application/octet-stream" }} label={`Manual download · ${filename}`} />
    <label className="button button-quiet file-button full-width">Verify saved package<input type="file" onChange={(event) => { onVerify(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
    {verification && <p className={verification.ok ? "manual-verify-result is-valid" : "manual-verify-result is-warn"} role="status">{verification.message}</p>}
  </details>;
}

export default function ResourceCatalog() {
  const [catalogs, setCatalogs] = useState<Catalogs | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [verification, setVerification] = useState<Record<string, Verification>>({});

  useEffect(() => {
    let live = true;
    if (!PRODUCTION_RESOURCE_CATALOG_ACCEPTED) {
      setLoading(false);
      return () => { live = false; };
    }
    const root = resourceRoot();
    loadResourceCatalog({ kind: "hyphenation", channel: "stable", resourcesRoot: root }).then(async (hyphenation) => {
      // Current C3 catalogs include Finnish in the normal nine-entry set.
      // Read the legacy one-entry route only when an older catalog lacks it.
      const hasFinnish = hyphenation?.entries.some((entry) => entry.code === "fi") ?? false;
      const finnish = hasFinnish ? null : await loadResourceCatalog({
        kind: "hyphenation", channel: "stable", resourcesRoot: root, finnishSupplement: true,
      });
      if (live) setCatalogs({ hyphenation, finnish });
    })
      .catch((reason: unknown) => { if (live) setError(reason instanceof Error ? reason.message : "C3 resource catalogs are unavailable."); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);

  async function verify(kind: "hyphenation" | "translation", catalog: ResourceCatalog, entry: ResourceEntry, file: File | undefined) {
    const key = identity(kind, catalog, entry);
    setVerification((state) => { const next = { ...state }; delete next[key]; return next; });
    if (!file) return;
    try {
      const expectedName = entry.assetPath.split("/").pop()!;
      if (file.name !== expectedName) throw new Error(`Choose ${expectedName}.`);
      if (file.size !== entry.bytes) throw new Error(`Size mismatch: expected ${entry.bytes.toLocaleString()} bytes.`);
      const digest = await sha256Hex(new Uint8Array(await file.arrayBuffer()));
      if (digest !== entry.sha256) throw new Error(`SHA-256 mismatch (${digest}).`);
      setVerification((state) => ({ ...state, [key]: { ok: true, message: "Saved file size and SHA-256 match this C3 catalog entry. The manifest is unsigned, so this does not authenticate its publisher." } }));
    } catch (reason) {
      setVerification((state) => ({ ...state, [key]: { ok: false, message: reason instanceof Error ? reason.message : "Could not verify the resource file." } }));
    }
  }

  const hyphenationCatalogs = [catalogs?.hyphenation, catalogs?.finnish].filter((catalog): catalog is ResourceCatalog => Boolean(catalog));
  const hyphenationEntries = hyphenationCatalogs.flatMap((catalog) => catalog.entries.map((entry) => ({ catalog, entry })));
  return <div className="resource-catalog" aria-live="polite">
    <div className="resource-catalog-meta">
      <span>C3 AssetCatalog v1 · stable</span>
      <code>/resources/catalogs/stable/hyphenation.json</code>
      <span>Translation route requires the exact C3 source and keyset hashes.</span>
    </div>
    <div className="notice notice-muted resource-contract-note">
      <strong>Manual SD install paths from Folio firmware <code>4eb26c791f60c0ac340f5ae700e805b19444254a</code></strong>
      <p>Fonts: copy a supported family to <code>/.fonts/&lt;family&gt;/</code> (preferred); legacy CPFONT builds may also discover <code>/fonts/&lt;family&gt;/</code>. Native TTF support is device/build-specific and remains separately gated.</p>
      <p>Languages: <code>/.crossink/languages/&lt;lowercase-code&gt;.yaml</code>. Hyphenation: <code>/.crossink/hyphenation/hyph-&lt;code&gt;.cphyph</code>.</p>
      <p>Dictionaries: one folder per StarDict dictionary under <code>/dictionaries/&lt;folder&gt;/</code> or <code>/.dictionaries/&lt;folder&gt;/</code>. It needs one uncompressed <code>.idx</code> and a matching <code>.dict</code> or <code>.dict.dz</code>; <code>.ifo</code> is optional. Firmware creates the disposable <code>.qidx</code> cache; do not distribute it.</p>
      <p>Paths describe manual SD placement only. They do not certify package compatibility across device profiles. Dictionary payloads/catalog entries remain unavailable pending C3 bounds, licensing, compatibility and trust approval; all unsigned candidates remain review-only.</p>
    </div>
    {loading && <p className="quiet" role="status">Checking C3’s stable resource catalogs…</p>}
    {error && <div className="notice notice-muted" role="status"><strong>C3 resource catalogs are unavailable.</strong><span>{error}</span></div>}
    <div className="resource-grid">
      <article className="resource-card">
        <span className="resource-category">NOOIR RESOURCE</span>
        <h3>Interface languages</h3>
        <p>Flat UTF-8 YAML validated against the exact English template hash, ordered keyset and 64 KiB language slot.</p>
        <span className="resource-pending">30 generated language packs are in the unsigned development candidate. Production listing awaits the exact C3 source/keyset binding and accepted signed catalog.</span>
        <code className="resource-route">/resources/catalogs/stable/translation/&lt;source-hash&gt;/&lt;keyset-hash&gt;.json</code>
      </article>
      <article className="resource-card">
        <span className="resource-category">NOOIR RESOURCE</span>
        <h3>Hyphenation packs</h3>
        <p>CPHY v1 Liang data with a 24-byte little-endian header and CRC32. English stays built in; Finnish is in the current nine-pack set.</p>
        {hyphenationEntries.length === 0 ? <span className="resource-pending">Nine CPHY packs are in the unsigned development candidate. Production listing awaits signed metadata and compatibility acceptance.</span> : <div className="resource-pack-list">
          {hyphenationEntries.map(({ catalog, entry }) => <ResourceEntryCard key={identity("hyphenation", catalog, entry)}
            kind="hyphenation" catalog={catalog} entry={entry} verification={verification[identity("hyphenation", catalog, entry)]}
            onVerify={(file) => void verify("hyphenation", catalog, entry, file)} />)}
        </div>}
        <code className="resource-route">/resources/catalogs/stable/hyphenation.json</code>
      </article>
      <article className="resource-card">
        <span className="resource-category">NOOIR RESOURCE</span>
        <h3>Publisher fonts</h3>
        <p>Published CrossPoint CPFONT v4 assets include NotoSerif and Bitter at sizes 8, 10, 12, 14, 16 and 18. A license-bearing immutable release was byte/CRC checked locally for review; C3 and S3 have not accepted its Nooir compatibility or provenance.</p>
        <span className="resource-pending">Candidate only · Lexend Deca source coverage is upright variable weight {lexendDecaCoverage.sourceFace.weightAxis.minimum}–{lexendDecaCoverage.sourceFace.weightAxis.maximum} (default {lexendDecaCoverage.sourceFace.weightAxis.default}; regular {lexendDecaCoverage.sourceFace.namedUprightWeights.regular}, bold {lexendDecaCoverage.sourceFace.namedUprightWeights.bold} axis instances); it has no italic face. No Lexend CPFONT output is included, and no synthetic italics are claimed. Keep built-in Noto Serif until compatible replacement packs are accepted.</span>
      </article>
      <article className="resource-card">
        <span className="resource-category">NOOIR RESOURCE</span>
        <h3>Offline resource ZIP</h3>
        <p>C3’s current generated bundle is marked incomplete while compatible fonts are pending.</p>
        <span className="resource-pending">C3 candidate only · marked incomplete and unsigned, so download distribution stays disabled</span>
      </article>
      <article className="resource-card">
        <span className="resource-category">NOOIR RESOURCE</span>
        <h3>Dictionaries</h3>
        <p>C3’s existing reader expects one StarDict folder with an uncompressed <code>.idx</code>, a matching <code>.dict</code> or <code>.dict.dz</code>, and optional <code>.ifo</code>. Copy the folder to <code>/dictionaries/&lt;folder&gt;/</code> (or <code>/.dictionaries/&lt;folder&gt;/</code> on builds using the hidden path). The reader creates its own <code>.qidx</code>; do not package that cache.</p>
        <span className="resource-pending">Website package fields, exact compatibility, resource limits and redistribution licenses await C3 confirmation. No dictionary is listed.</span>
      </article>
    </div>
    {DevelopmentResourceFixtures && <Suspense fallback={<p className="quiet">Loading local resource fixtures…</p>}><DevelopmentResourceFixtures /></Suspense>}
    <div className="notice notice-muted resource-contract-note">
      <strong>Language and hyphenation candidate compatibility: XTEINK X3 and original X4 · Folio Nooir 1.6.8-dev.</strong>
      <span>This compatibility does not extend to the font candidates, dictionaries, S3, X4 Pro, X4 Classic or Picco. SHA-256 values detect transfer changes but do not authenticate a publisher. Production catalog entries and direct-device installation remain gated until C3/S3 accept exact package bytes, signed metadata, device/firmware binding and manual installation instructions.</span>
    </div>
  </div>;
}
