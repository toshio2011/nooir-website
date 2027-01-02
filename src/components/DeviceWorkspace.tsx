import { useState, useSyncExternalStore, type FormEvent } from "react";
import {
  createSavedDevice,
  firmwareProfiles,
  loadSavedDevices,
  saveDevices,
  type DeviceSnapshot,
  type FirmwareProfileId,
  type SavedDevice,
} from "../devices/deviceConnection";
import { type FileSort, type MockFileEntry } from "../devices/mockFileSystem";
import { getDemoReaderApi, type MockReaderApi } from "../devices/mockReaderApi";
import { MockBookshelf, MockJournal, MockReaderSettings, MockTransfers } from "../devices/MockCompanionPanels";
import CrossPointPluginHost from "./CrossPointPluginHost";
import PluginHubCompanion from "./PluginHubCompanion";
import { SyncStagingPanel } from "./SyncStagingPanel";

const noSubscribe = () => () => {};
const noRevision = () => 0;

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
  const [readerApi, setReaderApi] = useState<MockReaderApi | null>(null);
  const [companionTab, setCompanionTab] = useState<"files" | "bookshelf" | "journal" | "settings" | "sync">("files");
  const [mockPath, setMockPath] = useState("/Books");
  const [mockQuery, setMockQuery] = useState("");
  const [mockType, setMockType] = useState<"all" | "files" | "folders">("all");
  const [mockSort, setMockSort] = useState<FileSort>("name");
  const [mockPage, setMockPage] = useState(0);
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);
  const [newFolderName, setNewFolderName] = useState("");
  const [renameName, setRenameName] = useState("");
  const [destinationPath, setDestinationPath] = useState("/Downloads");
  const [fileMessage, setFileMessage] = useState("");
  const [demoLoading, setDemoLoading] = useState(false);

  const selectedProfile = firmwareProfiles.find((profile) => profile.id === profileId)!;
  const apiRevision = useSyncExternalStore(readerApi?.subscribe ?? noSubscribe, readerApi?.getRevision ?? noRevision, noRevision);
  void apiRevision;
  const fileSystem = readerApi?.files ?? null;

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
      const localApi = getDemoReaderApi();
      const snapshot = await localApi.connect();
      setDemo(snapshot);
      setReaderApi(localApi);
      setMockPath("/Books");
      setMockPage(0);
      setSelectedPaths([]);
    } catch {
      setMessage("The local demo could not be loaded.");
    } finally {
      setDemoLoading(false);
    }
  }

  function clearDemo() {
    setDemo(null);
    setReaderApi(null);
    setSelectedPaths([]);
  }

  function showFileResult(text: string) {
    setSelectedPaths([]);
    setFileMessage(text);
  }

  function createMockFolder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!fileSystem) return;
    try {
      const created = fileSystem.createFolder(mockPath, newFolderName);
      setNewFolderName("");
      showFileResult(`Created ${created.name} in the simulation.`);
    } catch (error) { setFileMessage(error instanceof Error ? error.message : "The folder could not be created."); }
  }

  function renameMockSelection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!fileSystem || selectedPaths.length !== 1) return;
    try {
      const renamed = fileSystem.rename(selectedPaths[0]!, renameName);
      setRenameName("");
      showFileResult(`Renamed to ${renamed.name} in the simulation.`);
    } catch (error) { setFileMessage(error instanceof Error ? error.message : "The item could not be renamed."); }
  }

  function moveMockSelection() {
    if (!fileSystem || selectedPaths.length === 0) return;
    let moved = 0;
    try {
      for (const path of selectedPaths) { fileSystem.move(path, destinationPath); moved++; }
      showFileResult(`Moved ${moved} item${moved === 1 ? "" : "s"} in the simulation.`);
    } catch (error) {
      setSelectedPaths([]);
      setFileMessage(`${moved} item${moved === 1 ? "" : "s"} moved before the next item failed: ${error instanceof Error ? error.message : "operation failed"}`);
    }
  }

  function deleteMockSelection() {
    if (!fileSystem || selectedPaths.length === 0 || !window.confirm(`Delete ${selectedPaths.length} selected item${selectedPaths.length === 1 ? "" : "s"} from this simulation?`)) return;
    let removed = 0;
    for (const path of selectedPaths) {
      try { removed += fileSystem.delete(path); }
      catch (error) { setFileMessage(error instanceof Error ? error.message : "An item could not be deleted."); }
    }
    showFileResult(`Deleted ${removed} simulated item${removed === 1 ? "" : "s"}.`);
  }

  const filePage = fileSystem?.list(mockPath, { page: mockPage, pageSize: 50, query: mockQuery, type: mockType, sort: mockSort });
  const pageCount = filePage ? Math.ceil(filePage.totalEntries / filePage.pageSize) : 0;
  const folders = fileSystem?.folders() ?? [];
  const selectedSingle = selectedPaths.length === 1 ? fileSystem?.get(selectedPaths[0]!) : undefined;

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
            <p>For Folio Nooir 1.6.8, this companion uses manual handoff only. It does not call reader HTTP or WebSocket services, which are unauthenticated. Save an address here, then open the reader’s own web interface on your trusted network.</p>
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
            <nav className="companion-tabs" role="tablist" aria-label="Simulated Folio companion">
              {(["files", "bookshelf", "journal", "settings", "sync"] as const).map((tab) => <button key={tab} type="button" role="tab" aria-selected={companionTab === tab} onClick={() => setCompanionTab(tab)}>{tab === "files" ? "Files & transfers" : tab === "bookshelf" ? "Bookshelf" : tab === "journal" ? "Reading Journal" : tab === "settings" ? "Settings" : "Sync staging"}</button>)}
            </nav>
            {companionTab === "files" ? <div role="tabpanel" aria-label="Files and transfers">
            <section className="mock-file-manager" aria-label="Synthetic file manager">
              <div className="device-directory-heading"><div><p className="eyebrow">SIMULATED STORAGE</p><h4>Browse files</h4></div><span className="pill pill-muted">5,000 generated books</span></div>
              <p className="quiet">Every row and operation here is generated in memory. This is not connected to a reader.</p>
              <div className="mock-file-toolbar">
                <button className="button button-secondary" type="button" onClick={() => { setMockPath((path) => path === "/" ? "/" : path.slice(0, path.lastIndexOf("/")) || "/"); setMockPage(0); setSelectedPaths([]); }} disabled={mockPath === "/"}>Up one folder</button>
                <code aria-label="Current folder">{mockPath}</code>
                <label>Search<input aria-label="Search simulated files" type="search" value={mockQuery} onChange={(event) => { setMockQuery(event.target.value); setMockPage(0); }} placeholder="Find a file or folder" /></label>
                <label>Filter<select aria-label="Filter simulated entries" value={mockType} onChange={(event) => { setMockType(event.target.value as typeof mockType); setMockPage(0); }}><option value="all">Files and folders</option><option value="files">Files only</option><option value="folders">Folders only</option></select></label>
                <label>Sort<select aria-label="Sort simulated entries" value={mockSort} onChange={(event) => { setMockSort(event.target.value as FileSort); setMockPage(0); }}><option value="name">Name</option><option value="size">Size</option><option value="type">File type</option></select></label>
              </div>
              <p className="mock-file-count" role="status">{filePage?.totalEntries.toLocaleString()} {filePage?.totalEntries === 1 ? "entry" : "entries"} · page {filePage && filePage.totalEntries ? mockPage + 1 : 0} of {pageCount}</p>
              <ul className="demo-file-list mock-file-list">{filePage?.entries.map((file: MockFileEntry) => <li key={file.path}>
                <label className="mock-file-select"><input type="checkbox" aria-label={`Select ${file.name}`} checked={selectedPaths.includes(file.path)} onChange={(event) => setSelectedPaths((current) => event.target.checked ? [...current, file.path] : current.filter((path) => path !== file.path))} />
                  {file.directory ? <button type="button" className="mock-folder-link" onClick={() => { setMockPath(file.path); setMockPage(0); setSelectedPaths([]); }}>{file.name}</button> : <strong>{file.name}</strong>}
                </label><small>{file.directory ? "Folder" : formatBytes(file.sizeBytes)}</small>
              </li>)}</ul>
              <div className="mock-file-pages"><button className="button button-secondary" type="button" onClick={() => setMockPage((page) => Math.max(0, page - 1))} disabled={mockPage === 0}>Previous</button><button className="button button-secondary" type="button" onClick={() => setMockPage((page) => Math.min(Math.max(0, pageCount - 1), page + 1))} disabled={mockPage + 1 >= pageCount}>Next page</button></div>
              <div className="mock-file-actions">
                <form onSubmit={createMockFolder}><label>New folder<input value={newFolderName} onChange={(event) => setNewFolderName(event.target.value)} placeholder="Folder name" /></label><button className="button button-secondary" type="submit">Create folder</button></form>
                {selectedSingle && <form onSubmit={renameMockSelection}><label>Rename selected<input value={renameName} onChange={(event) => setRenameName(event.target.value)} placeholder={selectedSingle.name} /></label><button className="button button-secondary" type="submit">Rename</button></form>}
                {selectedPaths.length > 0 && <div className="mock-file-bulk"><span>{selectedPaths.length} selected</span><label>Move to<select aria-label="Move selected to folder" value={destinationPath} onChange={(event) => setDestinationPath(event.target.value)}>{folders.map((folder) => <option key={folder.path} value={folder.path}>{folder.path}</option>)}</select></label><button className="button button-secondary" type="button" onClick={moveMockSelection}>Move selected</button><button className="button button-secondary" type="button" onClick={deleteMockSelection}>Delete selected</button></div>}
              </div>
              {fileMessage && <p className="device-feedback" role="status">{fileMessage}</p>}
              <p className="quiet">For 1.6.8, upload, download, remote installation and transfer progress stay disabled here. Use the reader’s own Files page or manual file transfer.</p>
            </section>
              <MockTransfers api={readerApi!} />
            </div> : companionTab === "sync" ? <div role="tabpanel" aria-label="Sync staging"><SyncStagingPanel /></div> : <div role="tabpanel" aria-label={companionTab === "bookshelf" ? "Bookshelf" : companionTab === "journal" ? "Reading Journal" : "Reader Settings"}>
              {companionTab === "bookshelf" && <MockBookshelf api={readerApi!} />}
              {companionTab === "journal" && <MockJournal api={readerApi!} />}
              {companionTab === "settings" && <MockReaderSettings api={readerApi!} />}
            </div>}
            <button className="text-link" type="button" onClick={clearDemo}>Close simulation</button>
          </div>}
      </div>
      <CrossPointPluginHost />
      <PluginHubCompanion />
    </div>
  );
}
