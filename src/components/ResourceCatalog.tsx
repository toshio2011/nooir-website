import { lazy, Suspense } from "react";

const DevelopmentResourceFixtures = import.meta.env.DEV
  ? lazy(() => import("./DevelopmentResourceFixtures"))
  : null;

const FOLIO_RESOURCE_REVIEW_URL = "https://github.com/toshio2011/folio-nooir/pull/50";

export default function ResourceCatalog() {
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
    {DevelopmentResourceFixtures && <Suspense fallback={<p className="quiet">Loading synthetic local resource fixtures…</p>}>
      <DevelopmentResourceFixtures />
    </Suspense>}
  </div>;
}
