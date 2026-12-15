import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { deviceProfiles, type DeviceId } from "../deviceCatalog";
import { entriesForWebsiteProfile, folioProfileForWebsiteDevice, folioResourceContractUrl, folioReviewInventoryPageUrl, groupFontFamilies, loadWebsiteCatalogFeed, type WebsiteCatalogFeed } from "../resources/catalogFeed";
import LocalResourceImport from "./LocalResourceImport";

const DevelopmentResourceFixtures = import.meta.env.DEV
  ? lazy(() => import("./DevelopmentResourceFixtures"))
  : null;

export default function ResourceCatalog() {
  const [selectedDevice, setSelectedDevice] = useState(deviceProfiles[0]!.id);
  const [catalog, setCatalog] = useState<WebsiteCatalogFeed | null>(null);
  const [inventoryError, setInventoryError] = useState(false);
  useEffect(() => {
    let active = true;
    loadWebsiteCatalogFeed().then((data) => { if (active) setCatalog(data); })
      .catch(() => { if (active) setInventoryError(true); });
    return () => { active = false; };
  }, []);
  const profileHint = folioProfileForWebsiteDevice(selectedDevice);
  const compatibleEntries = useMemo(() => catalog ? entriesForWebsiteProfile(catalog, selectedDevice).filter((entry) => entry.kind !== "bitmap-font" && entry.kind !== "native-font") : [], [catalog, selectedDevice]);
  const fontGroups = useMemo(() => catalog ? groupFontFamilies(catalog) : [], [catalog]);
  const unqualifiedCount = catalog?.entries.filter((entry) => catalog.status === "approved" ? entry.compatibility !== "validated" : entry.compatibility === "not-qualified").length ?? 0;
  const isReviewOnly = !catalog || catalog.status === "review-only";

  return <div className="resource-catalog" aria-live="polite">
    <div className="resource-catalog-meta">
      <span>Official Folio Nooir resource catalog</span>
      <a href={folioResourceContractUrl} target="_blank" rel="noreferrer">Catalog contract</a>
      <a href={folioReviewInventoryPageUrl} target="_blank" rel="noreferrer">Pinned review inventory</a>
    </div>
    <article className="resource-card">
      <span className="resource-category">NOOIR RESOURCES</span>
      <h3>{isReviewOnly ? "Official packages" : "Folio catalog"}</h3>
      <p>Folio Nooir owns the authoritative resource catalog, compatibility metadata and approved download assets. This view consumes that catalog and keeps manual file handoff separate from direct device installation.</p>
      <span className="resource-pending">{isReviewOnly ? "Folio stable and RC catalogs are unpopulated. The pinned inventory is review-only; resource downloads and direct device installation remain disabled." : `Approved Folio catalog revision ${catalog.revision}. Manual downloads follow the catalog's accepted trust policy; direct device installation remains disabled.`}</span>
    </article>
    <section className="resource-review" aria-labelledby="resource-review-title">
      <div className="resource-review-heading">
        <div>
          <span className="resource-category">{isReviewOnly ? "PINNED FOLIO INVENTORY · REVIEW ONLY" : `FOLIO CATALOG · ${catalog.revision}`}</span>
          <h3 id="resource-review-title">Device profile filter</h3>
          <p>{isReviewOnly ? "These are unapproved profile hints from Folio’s pinned review inventory. A match does not establish device or firmware compatibility." : "Results show only resources whose accepted catalog metadata supports this device profile."}</p>
        </div>
        <label>Device profile
          <select value={selectedDevice} onChange={(event) => setSelectedDevice(event.target.value as typeof selectedDevice)}>
            {deviceProfiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
          </select>
        </label>
      </div>
      {inventoryError && <p className="quiet" role="status">The pinned Folio review inventory is temporarily unavailable. No resource files are served by this view.</p>}
      {!catalog && !inventoryError && <p className="quiet" role="status">Loading Folio resource metadata…</p>}
      {catalog?.sourceState === "offline-cache" && <p className="quiet" role="status">Offline: showing saved review metadata only. Resource packages are not cached or available to download.</p>}
      {catalog && <>
        <p className="resource-review-count" role="status">{compatibleEntries.length} {compatibleEntries.length === 1 ? "entry matches" : "entries match"} {isReviewOnly ? "the" : ""} <code>{profileHint}</code> {isReviewOnly ? "candidate hint" : "profile"}. {unqualifiedCount} {unqualifiedCount === 1 ? "entry has" : "entries have"} no qualified device profile metadata.</p>
        <ul className="resource-review-list">
          {compatibleEntries.map((entry) => <li key={`${entry.kind}:${entry.path}`}>
            <span><strong>{entry.kind}</strong><code>{entry.path}</code></span>
            <span>{entry.format} · {entry.bytes.toLocaleString()} bytes</span>
            <code>SHA-256 {entry.sha256}</code>
          </li>)}
          {compatibleEntries.length === 0 && <li>{isReviewOnly ? "No non-font candidate hints are recorded for this profile." : "No non-font resources are approved for this profile."}</li>}
        </ul>
        {fontGroups.length > 0 && <section className="resource-font-coverage" aria-label="Font family coverage">
          <h4>Font family coverage</h4>
          <p>Families, bitmap sizes and native styles come from each Folio catalog update. Review metadata is not a download or device-compatibility approval.</p>
          {fontGroups.map((group) => {
            const label = group.kind === "bitmap-font" ? "Bitmap" : "Native";
            const sizes = group.entries.map((entry) => entry.pointSize).filter((size): size is number => size !== undefined);
            const styleNames = [...new Set(group.entries.flatMap((entry) => [entry.style, ...(entry.styles ?? [])].filter((style): style is string => Boolean(style))))].sort();
            return <details key={`${group.kind}:${group.family}`} className="resource-font-family">
              <summary>{group.family} · {label} · {group.entries.length} {group.entries.length === 1 ? "file" : "files"}</summary>
              <ul>
                {group.entries.map((entry) => {
                  const profileMatched = entry.profiles.includes(profileHint) && (catalog.status === "review-only" ? entry.compatibility === "candidate-hint" : entry.compatibility === "validated");
                  const variant = entry.pointSize !== undefined ? `${entry.pointSize} pt` : entry.style ?? "font file";
                  return <li key={entry.path}>
                    <span><strong>{variant}</strong><code>{entry.path}</code></span>
                    <span>{(entry.styles ?? []).join(", ") || entry.format}{entry.variableFont ? " · variable" : ""}</span>
                    <span>{profileMatched ? (isReviewOnly ? "Candidate profile hint" : "Validated profile") : "No approved profile match"}</span>
                    <code>SHA-256 {entry.sha256}</code>
                  </li>;
                })}
              </ul>
              {group.kind === "bitmap-font" && sizes.length > 0 && <small>{Math.min(...sizes)}–{Math.max(...sizes)} pt · {styleNames.length ? styleNames.join(", ") : "style metadata pending"}</small>}
              {group.kind === "native-font" && <small>Styles: {styleNames.length ? styleNames.join(", ") : "not specified"}</small>}
            </details>;
          })}
        </section>}
      </>}
    </section>
    <LocalResourceImport selectedDevice={selectedDevice as DeviceId} />
    {DevelopmentResourceFixtures && <Suspense fallback={<p className="quiet">Loading synthetic local resource fixtures…</p>}>
      <DevelopmentResourceFixtures />
    </Suspense>}
  </div>;
}
