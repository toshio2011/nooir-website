import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { deviceProfiles } from "../deviceCatalog";
import { candidateEntriesForDevice, loadReviewInventory, profileHintForWebsiteDevice, type ReviewInventory } from "../resources/reviewInventory";

const DevelopmentResourceFixtures = import.meta.env.DEV
  ? lazy(() => import("./DevelopmentResourceFixtures"))
  : null;

const FOLIO_RESOURCE_REVIEW_URL = "https://github.com/toshio2011/folio-nooir/pull/50";

export default function ResourceCatalog() {
  const [selectedDevice, setSelectedDevice] = useState(deviceProfiles[0]!.id);
  const [inventory, setInventory] = useState<ReviewInventory | null>(null);
  const [inventoryError, setInventoryError] = useState(false);
  useEffect(() => {
    let active = true;
    loadReviewInventory().then((data) => { if (active) setInventory(data); })
      .catch(() => { if (active) setInventoryError(true); });
    return () => { active = false; };
  }, []);
  const profileHint = profileHintForWebsiteDevice(selectedDevice);
  const hintedEntries = useMemo(() => inventory ? candidateEntriesForDevice(inventory, selectedDevice) : [], [inventory, selectedDevice]);
  const unqualifiedCount = inventory?.entries.filter((entry) => entry.candidateProfiles.length === 0).length ?? 0;

  return <div className="resource-catalog" aria-live="polite">
    <div className="resource-catalog-meta">
      <span>Official Folio Nooir resource inventory</span>
      <a href={FOLIO_RESOURCE_REVIEW_URL} target="_blank" rel="noreferrer">Review PR #50</a>
    </div>
    <article className="resource-card">
      <span className="resource-category">NOOIR RESOURCES</span>
      <h3>Official packages</h3>
      <p>Folio Nooir owns the shared resource inventory, compatibility metadata and approved download assets. The Website will display that catalog and link to those immutable assets after its publication and trust requirements are accepted.</p>
      <span className="resource-pending">PR #50 is review-only. It contains no production catalog or approved download endpoint; resource downloads and direct device installation remain disabled.</span>
    </article>
    <section className="resource-review" aria-labelledby="resource-review-title">
      <div className="resource-review-heading">
        <div>
          <span className="resource-category">PINNED FOLIO INVENTORY · REVIEW ONLY</span>
          <h3 id="resource-review-title">Device profile filter</h3>
          <p>These are unapproved profile hints from Folio’s pinned review inventory. A match does not establish device or firmware compatibility.</p>
        </div>
        <label>Device profile
          <select value={selectedDevice} onChange={(event) => setSelectedDevice(event.target.value as typeof selectedDevice)}>
            {deviceProfiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
          </select>
        </label>
      </div>
      {inventoryError && <p className="quiet" role="status">The pinned Folio review inventory is temporarily unavailable. No resource files are served by this view.</p>}
      {!inventory && !inventoryError && <p className="quiet" role="status">Loading pinned review metadata…</p>}
      {inventory && <>
        <p className="resource-review-count" role="status">{hintedEntries.length} {hintedEntries.length === 1 ? "entry carries" : "entries carry"} the <code>{profileHint}</code> candidate hint. {unqualifiedCount} {unqualifiedCount === 1 ? "entry has" : "entries have"} no device hint and {unqualifiedCount === 1 ? "is" : "are"} excluded.</p>
        <ul className="resource-review-list">
          {hintedEntries.map((entry) => <li key={`${entry.kind}:${entry.path}`}>
            <span><strong>{entry.kind}</strong><code>{entry.path}</code></span>
            <span>{entry.format} · {entry.bytes.toLocaleString()} bytes</span>
            <code>SHA-256 {entry.sha256}</code>
          </li>)}
          {hintedEntries.length === 0 && <li>No candidate hints are recorded for this profile.</li>}
        </ul>
      </>}
    </section>
    {DevelopmentResourceFixtures && <Suspense fallback={<p className="quiet">Loading synthetic local resource fixtures…</p>}>
      <DevelopmentResourceFixtures />
    </Suspense>}
  </div>;
}
