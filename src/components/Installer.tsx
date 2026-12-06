import { useEffect, useMemo, useState } from "react";
import { deviceCanvasLabel, deviceProfiles, type DeviceId } from "../deviceCatalog";
import { findManifestArtifact, findManualFirmwareAsset, findReleaseChecksumAsset, loadReleaseNotes, verifyReleaseManifest, type PublicRelease, type ReleaseAsset, type VerifiedRelease, downloadVerifiedArtifact } from "../installer/releases";
import { sha256Hex } from "../installer/manifest";
import { readOnlyDiagnostic } from "../installer/serialDiagnostics";
import type { DeviceDiagnostic } from "../installer/partition";
import SerialConsole from "./SerialConsole";
import BackupInspector from "./BackupInspector";

function saveBytes(bytes: Uint8Array, name: string) {
    const safeBytes = new Uint8Array(bytes.length); safeBytes.set(bytes);
    const url = URL.createObjectURL(new Blob([safeBytes.buffer], { type: "application/octet-stream" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export default function Installer() {
  const [deviceId, setDeviceId] = useState<DeviceId>("x4");
  const [channel, setChannel] = useState<"stable" | "preview">("stable");
  const [releases, setReleases] = useState<PublicRelease[]>([]);
  const [selectedTag, setSelectedTag] = useState("");
  const [verified, setVerified] = useState<VerifiedRelease | null>(null);
  const [manifestMessage, setManifestMessage] = useState("Loading public firmware releases…");
  const [releaseError, setReleaseError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [manualVerification, setManualVerification] = useState<{ success: boolean; message: string } | null>(null);
  const [diagnostic, setDiagnostic] = useState<DeviceDiagnostic | null>(null);
  const [diagnosticMessage, setDiagnosticMessage] = useState("");

  const selectedDevice = deviceProfiles.find((device) => device.id === deviceId)!;
  const channelReleases = useMemo(
    () => releases.filter((release) => (channel === "preview" ? release.prerelease : !release.prerelease)),
    [channel, releases],
  );
  const selectedRelease = channelReleases.find((release) => release.tag_name === selectedTag) ?? channelReleases[0];
  const artifact = verified ? findManifestArtifact(verified, deviceId) : undefined;
  const manualAsset = selectedRelease ? findManualFirmwareAsset(selectedRelease, deviceId) : undefined;
  const checksumAsset = selectedRelease ? findReleaseChecksumAsset(selectedRelease) : undefined;

  useEffect(() => setManualVerification(null), [deviceId, selectedTag, channel]);

  useEffect(() => {
    let current = true;
    loadReleaseNotes().then((items) => {
      if (!current) return;
      setReleases(items);
      const latestStable = items.find((item) => !item.prerelease);
      setSelectedTag(latestStable?.tag_name ?? "");
      setReleaseError("");
    }).catch((error: unknown) => {
      if (!current) return;
      setReleaseError(error instanceof Error ? error.message : "Public release list could not be loaded.");
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, []);

  useEffect(() => {
    let current = true;
    setVerified(null);
    if (!selectedRelease) {
      setManifestMessage(channel === "preview" ? "No preview release is available." : "No stable release is available.");
      return () => { current = false; };
    }
    setSelectedTag(selectedRelease.tag_name);
    setManifestMessage("Checking the release manifest…");
    verifyReleaseManifest(selectedRelease).then((result) => {
      if (!current) return;
      setVerified(result);
      setManifestMessage("Signed release manifest verified.");
    }).catch((error: unknown) => {
      if (!current) return;
      setManifestMessage(error instanceof Error ? error.message : "Release manifest could not be verified.");
    });
    return () => { current = false; };
  }, [selectedRelease, channel]);

  async function connectAndDiagnose() {
    setDiagnostic(null);
    setDiagnosticMessage("Waiting for device selection…");
    try {
      const result = await readOnlyDiagnostic(deviceId, setDiagnosticMessage);
      setDiagnostic(result);
      setDiagnosticMessage("Read-only check complete.");
    } catch (error) {
      setDiagnosticMessage(error instanceof Error ? error.message : "Could not inspect the connected device.");
    }
  }

  async function downloadFirmware() {
    if (!verified || !artifact || !selectedRelease) return;
    setBusy(true);
    setManifestMessage("Downloading firmware and checking its SHA-256 digest…");
    try {
      const bytes = await downloadVerifiedArtifact(verified, artifact);
      saveBytes(bytes, artifact.filename);
      setManifestMessage(`Verified ${artifact.filename} · ${artifact.sha256}`);
    } catch (error) {
      setManifestMessage(error instanceof Error ? error.message : "Firmware download could not be verified.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyManualFirmware(file: File | undefined, expected: ReleaseAsset | undefined) {
    setManualVerification(null);
    if (!file || !expected) return;
    try {
      if (file.name !== expected.name) throw new Error(`Choose the exact release filename: ${expected.name}.`);
      if (file.size !== expected.size) throw new Error(`File size mismatch: expected ${expected.size.toLocaleString()} bytes, received ${file.size.toLocaleString()}.`);
      const hash = await sha256Hex(new Uint8Array(await file.arrayBuffer()));
      const match = expected.digest?.match(/^sha256:([a-f0-9]{64})$/i);
      if (!match) {
        setManualVerification({ success: false, message: `Size matches. Local SHA-256: ${hash}. GitHub did not provide an API digest for this asset, so checksum verification is incomplete.` });
      } else if (hash !== match[1]!.toLowerCase()) {
        setManualVerification({ success: false, message: `SHA-256 mismatch. Local digest: ${hash}. Do not use this file.` });
      } else {
        setManualVerification({ success: true, message: `Exact filename, ${expected.size.toLocaleString()}-byte size and SHA-256 match GitHub's API metadata.` });
      }
    } catch (error) {
      setManualVerification({ success: false, message: error instanceof Error ? error.message : "Could not verify the local firmware file." });
    }
  }

  return (
    <div className="installer-grid">
      <div className="installer-panel">
        <div className="panel-topline"><span className="panel-index">A</span><span>Folio Nooir installer</span><span className="pill pill-muted">Careful by design</span></div>
        <div className="installer-controls">
          <label className="field-label" htmlFor="installer-device">Your device</label>
          <select id="installer-device" value={deviceId} onChange={(event) => { setDeviceId(event.target.value as DeviceId); setDiagnostic(null); }}>
            {deviceProfiles.map((device) => <option value={device.id} key={device.id}>{device.name}</option>)}
          </select>
          <p className="field-hint">{selectedDevice.platform} · {deviceCanvasLabel(selectedDevice)} · {selectedDevice.installNote}</p>

          <div className="form-row">
            <div>
              <label className="field-label" htmlFor="installer-channel">Release channel</label>
              <select id="installer-channel" value={channel} onChange={(event) => { setChannel(event.target.value as "stable" | "preview"); setSelectedTag(""); }}>
                <option value="stable">Stable</option>
                <option value="preview">Preview</option>
                <option value="experimental" disabled>Experimental · not approved</option>
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="installer-version">Firmware version</label>
              <select id="installer-version" value={selectedRelease?.tag_name ?? ""} disabled={loading || channelReleases.length === 0} onChange={(event) => setSelectedTag(event.target.value)}>
                {channelReleases.length === 0 && <option value="">No releases found</option>}
                {channelReleases.map((release) => <option value={release.tag_name} key={release.id}>{release.name || release.tag_name}</option>)}
              </select>
            </div>
          </div>

          {selectedRelease && <div className="release-note-card">
            <div><span className="release-tag">{selectedRelease.tag_name}</span><span className="quiet"> · {new Date(selectedRelease.published_at).toLocaleDateString()}</span></div>
            <p>{selectedRelease.body || "No release notes were attached to this release."}</p>
            <a className="text-link" href={selectedRelease.html_url} target="_blank" rel="noreferrer">Read complete release notes</a>
          </div>}
          {releaseError && <div className="notice notice-warn"><strong>GitHub releases are unavailable in this environment.</strong><span>{releaseError}</span></div>}

          <div className="manifest-state" role="status">
            <span className={verified ? "status-dot" : "status-dot status-dot-warm"} aria-hidden="true" />
            <div><strong>{verified ? "Authenticated manifest" : "Firmware download locked"}</strong><span>{manifestMessage}</span></div>
          </div>
          {artifact ? <button className="button button-primary full-width" type="button" disabled={busy} onClick={downloadFirmware}>{busy ? "Verifying download…" : `Download verified ${artifact.filename}`}</button> : manualAsset ? <div className="manual-download-group">
            <a className="button button-secondary full-width" href={manualAsset.browser_download_url} download={manualAsset.name} target="_blank" rel="noreferrer">Download {manualAsset.name} from GitHub</a>
            <p className="fine-print"><strong>Manual OTA asset · {manualAsset.size.toLocaleString()} exact bytes.</strong> This is an OTA application BIN, not a first-install or recovery image. Save it, then select it below to compare its size and SHA-256 with GitHub release metadata{manualAsset.digest ? ` (${manualAsset.digest})` : ""}. {checksumAsset && <>You can also <a className="text-link" href={checksumAsset.browser_download_url} target="_blank" rel="noreferrer">download SHA256SUMS.txt</a>.</>}</p>
            <label className="button button-secondary file-button full-width">Verify a saved BIN locally<input type="file" accept=".bin,application/octet-stream" onChange={(event) => { void verifyManualFirmware(event.target.files?.[0], manualAsset); event.currentTarget.value = ""; }} /></label>
            {manualVerification && <p className={manualVerification.success ? "manual-verify-result is-valid" : "manual-verify-result is-warn"} role="status">{manualVerification.message}</p>}
            <p className="fine-print">GitHub API hash comparison checks download integrity but is not the C3 signed authenticity contract. Manual downloads never enable browser flashing.</p>
          </div> : <button className="button button-disabled full-width" type="button" disabled title="The selected release has no canonical firmware BIN for this device.">No firmware BIN in this release <span aria-hidden="true">⌁</span></button>}
          {verified && !artifact && <p className="fine-print">No signed artifact for this device appears in the verified release manifest.</p>}
        </div>
      </div>

      <aside className="diagnostic-panel">
        <div className="panel-topline"><span className="panel-index">B</span><span>Read-only device check</span><span className="reader-wave" aria-hidden="true">◉</span></div>
        <div className="diagnostic-body">
          <div className="diagnostic-illustration" aria-hidden="true"><div className="usb-cable" /><div className="usb-device"><span /><span /><span /></div><div className="usb-reader"><span>NOOIR</span><i /></div></div>
          <h3>Check the hardware profile first.</h3>
          <p>Web Serial reads the chip family and partition table. The processor name alone never identifies a device. No flash data is changed.</p>
          <button className="button button-secondary full-width" type="button" onClick={connectAndDiagnose}>Connect for read-only check</button>
          <p className="serial-note">Requires a recent Chromium browser on desktop over HTTPS. Mobile browsers do not provide Web Serial.</p>
          {diagnosticMessage && <div className="diagnostic-result" role="status"><strong>Diagnostic status</strong><span>{diagnosticMessage}</span></div>}
          {diagnostic && <div className="diagnostic-result">
            <strong>{diagnostic.layout === "unknown" ? "Unknown partition layout" : diagnostic.layout}</strong>
            <span>{diagnostic.chipName} · {diagnostic.flashSizeBytes / (1024 * 1024)} MiB flash · {diagnostic.partitions.length} partitions</span>
            <ul>{diagnostic.partitions.map((part) => <li key={`${part.offset}-${part.label}`}><code>{part.label}</code><span>0x{part.offset.toString(16)} · {Math.round(part.size / 1024)} KiB</span></li>)}</ul>
            {diagnostic.warnings.map((warning) => <span className="warning-line" key={warning}>{warning}</span>)}
          </div>}
          <div className="protection-note"><span aria-hidden="true">✳</span><p>First-install offsets, recovery requirements and protected partitions still need device-owner acceptance. Unknown layouts stay locked.</p></div>
          <SerialConsole />
          <BackupInspector />
        </div>
      </aside>
    </div>
  );
}
