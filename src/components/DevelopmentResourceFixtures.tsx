import { devResourceDownloadFixtures } from "../resources/devResourceFixtures";
import VerifiedResourceDownload from "./VerifiedResourceDownload";

export default function DevelopmentResourceFixtures() {
  const base = new URL(import.meta.env.BASE_URL, globalThis.location.origin);
  return <section className="resource-fixture-panel" aria-labelledby="resource-fixture-heading">
    <div><span className="resource-category">DEVELOPMENT ONLY</span><h3 id="resource-fixture-heading">Verified download workflow fixtures</h3>
      <p>These tiny local fixtures test progress, cancellation, size checks, checksums and ZIP downloads. They are synthetic, invalid for device installation and omitted from production builds.</p></div>
    <div className="resource-fixture-list">
      {devResourceDownloadFixtures.map((fixture) => <article className="resource-fixture" key={fixture.id}>
        <strong>{fixture.label}</strong><span>{fixture.category} · {fixture.bytes.toLocaleString()} bytes</span>
        <p>{fixture.note}</p><code>SHA-256 {fixture.sha256}</code>
        <VerifiedResourceDownload descriptor={fixture} label={`Download ${fixture.filename}`} />
      </article>)}
    </div>
    <code className="resource-route">Local fixture root: {base.pathname}tests/fixtures/resource-download-v1/</code>
  </section>;
}
