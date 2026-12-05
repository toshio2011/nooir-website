import { useState, type FormEvent } from "react";
import {
  createSavedDevice,
  demoDeviceAdapter,
  firmwareProfiles,
  loadSavedDevices,
  saveDevices,
  type DeviceFileEntry,
  type DeviceSnapshot,
  type FirmwareProfileId,
  type SavedDevice,
} from "../devices/deviceConnection";

function getStoredDevices(): SavedDevice[] {
  try { return loadSavedDevices(window.localStorage); }
  catch { return []; }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024 * 1024) >= 1 ? bytes / (1024 * 1024 * 1024) : bytes / (1024 * 1024)).toFixed(1)} ${bytes / (1024 * 1024 * 1024) >= 1 ? "GB" : "MB"}`;
}

export default function DeviceWorkspace() {
  const [devices, setDevices] = useState(getStoredDevices);
  const [label, setLabel] = useState("");
  const [address, setAddress] = useState("");
  const [profileId, setProfileId] = useState<FirmwareProfileId>("folio-nooir");
  const [message, setMessage] = useState("");
  const [demo, setDemo] = useState<DeviceSnapshot | null>(null);
  const [demoFiles, setDemoFiles] = useState<readonly DeviceFileEntry[]>([]);
  const [demoLoading, setDemoLoading] = useState(false);

  const selectedProfile = firmwareProfiles.find((profile) => profile.id === profileId)!;

  function submitDevice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const saved = createSavedDevice({ address, label, profileId });
      const next = [saved, ...devices.filter((entry) => entry.address !== saved.address)].slice(0, 12);
      saveDevices(next, window.localStorage);
      setDevices(next);
      setLabel("");
      setAddress("");
      setMessage(`${saved.label} saved in this browser. No device was contacted.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save this reader address.");
    }
  }

  function removeDevice(device: SavedDevice) {
    const next = devices.filter((entry) => entry.id !== device.id);
    try {
      saveDevices(next, window.localStorage);
      setDevices(next);
      setMessage(`${device.label} was removed from this browser.`);
    } catch {
      setMessage("This browser could not update its local device list.");
    }
  }

  async function runDemo() {
    setDemoLoading(true);
    setMessage("");
    try {
      const snapshot = await demoDeviceAdapter.connect();
      const files = await demoDeviceAdapter.listFiles("/Books");
      setDemo(snapshot);
      setDemoFiles(files);
    } catch {
      setMessage("The local demo could not be loaded.");
    } finally {
      setDemoLoading(false);
    }
  }

  function clearDemo() {
    setDemo(null);
    setDemoFiles([]);
  }

  return (
    <div className="device-workspace">
      <div className="device-connect-panel">
        <div className="panel-topline">
          <span className="panel-index">01</span><span>Reader connections</span>
          <span className="pill pill-muted">Local-only addresses</span>
        </div>
        <div className="device-connect-body">
          <div className="device-security-note" role="note">
            <strong>Direct connection is not enabled from this hosted HTTPS site.</strong>
            <p>Folio and compatible firmware expose unauthenticated local HTTP and WebSocket services. Browser security blocks this HTTPS page from calling them. Save an address here, then open the reader’s own web interface on your trusted network.</p>
          </div>
          <form className="device-address-form" onSubmit={submitDevice}>
            <label>
              <span className="field-label">Reader name</span>
              <input value={label} onChange={(event) => setLabel(event.target.value)} maxLength={56} placeholder="Bedside reader" required />
            </label>
            <label>
              <span className="field-label">Reader IP address or local hostname</span>
              <input value={address} onChange={(event) => setAddress(event.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="192.168.1.100 or reader.local" required />
            </label>
            <label>
              <span className="field-label">Firmware profile · selected by you</span>
              <select value={profileId} onChange={(event) => setProfileId(event.target.value as FirmwareProfileId)}>
                {firmwareProfiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.label}</option>)}
              </select>
            </label>
            <button className="button button-primary" type="submit">Save reader</button>
          </form>
          <p className="device-local-note">Names and addresses stay in this browser’s local storage. No passwords, books or device contents are saved or sent by this form.</p>
          {message && <p className="device-feedback" role="status">{message}</p>}
        </div>
      </div>

      <div className="device-directory-panel">
        <div className="device-directory-heading">
          <div><p className="eyebrow">YOUR READERS</p><h3>Saved addresses</h3></div>
          <span className="quiet">{devices.length} / 12</span>
        </div>
        {devices.length === 0 ? <p className="device-empty">Saved readers will appear here. Saving an address does not test or connect to it.</p> :
          <ul className="saved-device-list">
            {devices.map((device) => {
              const profile = firmwareProfiles.find((candidate) => candidate.id === device.profileId)!;
              return <li className="saved-device-card" key={device.id}>
                <div className="saved-device-title">
                  <div><h4>{device.label}</h4><code>{device.address}</code></div>
                  <span className="device-connection-state">Saved · not connected</span>
                </div>
                <p className="quiet">Profile selected: {profile.label}. {profile.statusIdentity}</p>
                <div className="device-page-links" aria-label={`${profile.label} built-in pages`}>
                  {profile.pages.map((page) => <a className="button button-secondary" key={page.path} href={`http://${device.address}${page.path}`} target="_blank" rel="noopener noreferrer">Open {page.label}</a>)}
                </div>
                <details className="device-capability-details">
                  <summary>Known firmware capabilities</summary>
                  <ul>{profile.knownCapabilities.map((capability) => <li key={capability}>{capability}</li>)}</ul>
                  <p className="quiet">{profile.limitation}</p>
                </details>
                <button className="text-link device-remove" type="button" onClick={() => removeDevice(device)}>Remove saved address</button>
              </li>;
            })}
          </ul>}
      </div>

      <div className="device-demo-panel">
        <div className="device-directory-heading">
          <div><p className="eyebrow">ADAPTER DEVELOPMENT</p><h3>Try a simulated reader</h3></div>
          <span className="pill pill-muted">No network access</span>
        </div>
        <p className="quiet">The mock adapter exercises a common status and file-list model with generated sample data. It does not imitate a real device response or make any network request.</p>
        {!demo ? <button className="button button-secondary" type="button" onClick={runDemo} disabled={demoLoading}>{demoLoading ? "Loading local fixture…" : "Load synthetic X4 fixture"}</button> :
          <div className="demo-device-result">
            <div className="device-security-note demo-banner"><strong>SIMULATION ONLY · no real reader is connected</strong></div>
            <div className="demo-status-grid">
              <div><span>Device</span><strong>{demo.hardware}</strong></div>
              <div><span>Firmware</span><strong>{demo.firmwareVersion}</strong></div>
              <div><span>Battery</span><strong>{demo.batteryPercent}% · synthetic</strong></div>
              <div><span>Storage</span><strong>{formatBytes(demo.storageFreeBytes)} free of {formatBytes(demo.storageTotalBytes)} · synthetic</strong></div>
              <div><span>Connection</span><strong>{demo.network}</strong></div>
              <div><span>Capabilities</span><strong>{demo.capabilities.length} fixture entries</strong></div>
            </div>
            <h4>Mock file listing</h4>
            <ul className="demo-file-list">{demoFiles.map((file) => <li key={file.path}><span>{file.directory ? "Folder" : "File"}</span><strong>{file.name}</strong><small>{file.directory ? "—" : formatBytes(file.sizeBytes)}</small></li>)}</ul>
            <button className="text-link" type="button" onClick={clearDemo}>Close simulation</button>
          </div>}
      </div>
    </div>
  );
}
