import { useEffect, useMemo, useState, type FormEvent } from "react";
import { deviceProfiles, type DeviceId } from "../deviceCatalog";
import { createLocalResourceVault, type LocalResource, type LocalResourceKind } from "../resources/localResourceVault";

const kindLabels: Record<LocalResourceKind, string> = {
  translation: "Interface language pack",
  hyphenation: "Hyphenation pack",
  "bitmap-font": "Bitmap font pack",
  "native-font": "Native font file",
  dictionary: "Dictionary package",
  "offline-bundle": "Offline resource ZIP",
};

export default function LocalResourceImport({ selectedDevice }: { selectedDevice: DeviceId }) {
  const vault = useMemo(() => createLocalResourceVault(), []);
  const [resources, setResources] = useState<LocalResource[]>([]);
  const [kind, setKind] = useState<LocalResourceKind>("translation");
  const [profiles, setProfiles] = useState<DeviceId[]>([selectedDevice]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function refresh() {
    try { setResources(await vault.list(selectedDevice)); setError(""); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Local resource storage is unavailable."); }
  }
  useEffect(() => { void refresh(); }, [selectedDevice]);

  async function importFile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = (form.elements.namedItem("resource-file") as HTMLInputElement).files?.[0];
    if (!file) { setError("Choose a local resource file first."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const record = await vault.importFile(file, kind, profiles);
      setMessage(`${record.filename} was saved in this browser. SHA-256 ${record.sha256}.`);
      (form.elements.namedItem("resource-file") as HTMLInputElement).value = "";
      await refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "The local resource could not be imported."); }
    finally { setBusy(false); }
  }

  async function exportResource(resource: LocalResource) {
    setBusy(true); setError("");
    try {
      const content = await vault.getContent(resource.id);
      const url = URL.createObjectURL(content);
      const anchor = document.createElement("a");
      anchor.href = url; anchor.download = resource.filename; anchor.rel = "noopener";
      document.body.append(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "The saved resource could not be verified."); }
    finally { setBusy(false); }
  }

  async function removeResource(resource: LocalResource) {
    if (!window.confirm(`Remove ${resource.filename} from this browser?`)) return;
    setBusy(true); setError("");
    try { await vault.remove(resource.id); setMessage(`${resource.filename} was removed from this browser.`); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "The local resource could not be removed."); }
    finally { setBusy(false); }
  }

  return <section className="local-resource-import" aria-labelledby="local-resource-heading">
    <h4 id="local-resource-heading">Import resources from this device</h4>
    <p>Files stay in this browser and are not uploaded. Browser storage is not encrypted and may be cleared by the browser. Importing computes a checksum; it does not authenticate the source, inspect package contents, or install anything. Profile labels are your notes and are not compatibility validation.</p>
    <form onSubmit={(event) => void importFile(event)}>
      <label>Resource type
        <select value={kind} onChange={(event) => setKind(event.target.value as LocalResourceKind)}>
          {Object.entries(kindLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
      </label>
      <fieldset><legend>Personal device labels</legend>
        {deviceProfiles.map((profile) => <label key={profile.id} className="local-resource-profile">
          <input type="checkbox" checked={profiles.includes(profile.id)} onChange={(event) => setProfiles((current) => event.target.checked
            ? [...current, profile.id] : current.filter((id) => id !== profile.id))} />
          {profile.name}
        </label>)}
      </fieldset>
      <label>Resource file (up to 16 MiB)
        <input name="resource-file" type="file" required />
      </label>
      <button type="submit" disabled={busy || profiles.length === 0}>{busy ? "Importing locally…" : "Import to this browser"}</button>
    </form>
    {message && <p role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
    <h5>Saved for {deviceProfiles.find((profile) => profile.id === selectedDevice)?.name}</h5>
    {resources.length === 0 ? <p>No local resources are tagged for this profile.</p> : <ul className="local-resource-list">
      {resources.map((resource) => <li key={resource.id}>
        <span><strong>{kindLabels[resource.kind]}</strong><code>{resource.filename}</code>
          <small>{resource.bytes.toLocaleString()} bytes · checksum recorded · user-assigned profile label</small>
          <code>SHA-256 {resource.sha256}</code></span>
        <span className="local-resource-actions"><button type="button" disabled={busy} onClick={() => void exportResource(resource)}>Save for manual handoff</button>
          <button type="button" disabled={busy} aria-label={`Remove ${resource.filename}`} onClick={() => void removeResource(resource)}>Remove</button></span>
      </li>)}
    </ul>}
  </section>;
}
