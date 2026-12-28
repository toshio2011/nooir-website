import { useEffect, useMemo, useState } from "react";
import { WebsiteRelayContractClient, type PluginInventoryEntry, type PluginPermission } from "../devices/websiteRelayContractClient";

const ownerEnabled = import.meta.env.VITE_NOOIR_OWNER_RELAY === "1";
const capabilities = ["ReaderMetadataRead", "ReaderProgressEventsV1"] as const;
type Action = "install" | "update" | "remove" | "enable" | "disable";
function requestId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export default function PluginHubCompanion() {
  const [deviceId, setDeviceId] = useState("");
  const [client, setClient] = useState<WebsiteRelayContractClient | null>(null);
  const [entries, setEntries] = useState<PluginInventoryEntry[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [permission, setPermission] = useState<PluginPermission | null>(null);
  const [actionId, setActionId] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const selected = entries.find((entry) => entry.id === selectedId);
  const selectedClient = useMemo(() => client, [client]);

  useEffect(() => {
    let active = true;
    if (!selectedClient || !selected) { setPermission(null); return () => { active = false; }; }
    void selectedClient.getPluginPermissions(deviceId, selected).then((grant) => { if (active) setPermission(grant); })
      .catch((error: unknown) => { if (active) { setPermission(null); setStatus(error instanceof Error ? error.message : "Could not read plugin permissions."); } });
    return () => { active = false; };
  }, [deviceId, selectedClient, selected]);

  async function loadInventory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ownerEnabled) return;
    setBusy(true); setStatus("Checking the signed-in Website session and paired-device access…");
    try {
      const nextClient = new WebsiteRelayContractClient({ baseUrl: window.location.origin, enabled: true });
      const inventory = await nextClient.getPluginInventory(deviceId.trim());
      setClient(nextClient); setEntries(inventory.entries); setSelectedId(inventory.entries[0]?.id ?? ""); setActionId("");
      setStatus(inventory.entries.length ? `Loaded ${inventory.entries.length} device-compatible signed inventory entries.` : "The paired device has no compatible Plugin Hub entries in the current signed inventory.");
    } catch (error) {
      setClient(null); setEntries([]); setSelectedId(""); setPermission(null);
      setStatus(error instanceof Error ? error.message : "Could not load the paired device's Plugin Hub inventory.");
    } finally { setBusy(false); }
  }

  async function savePermissions(next: string[]) {
    if (!client || !selected) return;
    setBusy(true);
    try {
      const request = { schema: "nooir.plugin-permission.v1" as const, deviceId: deviceId.trim(), pluginId: selected.id,
        version: selected.version, catalogSha256: selected.catalogSha256, capabilities: next as PluginPermission["capabilities"] };
      await client.setPluginPermissions(request, selected);
      const current = await client.getPluginPermissions(deviceId.trim(), selected);
      setPermission(current); setStatus(current.capabilities.length ? "Plugin permissions saved and read back from the relay." : "Plugin permissions revoked and confirmed empty.");
    } catch (error) { setStatus(error instanceof Error ? error.message : "Could not update plugin permissions."); }
    finally { setBusy(false); }
  }

  async function queueAction(action: Action) {
    if (!client || !selected) return;
    if (action === "remove" && !window.confirm(`Remove ${selected.id} from the connected reader?`)) return;
    setBusy(true); setStatus(`Sending ${action} to the authenticated device queue…`);
    try {
      const receipt = await client.queuePluginAction({ schema: "nooir.plugin-action.request.v1", requestId: requestId(), deviceId: deviceId.trim(),
        pluginId: selected.id, version: selected.version, catalogSha256: selected.catalogSha256, action }, selected);
      setActionId(receipt.actionId); setStatus(`Action queued for the reader (expires ${new Date(receipt.expiresAt).toLocaleString()}). Refresh status after the reader processes its queue.`);
    } catch (error) { setStatus(error instanceof Error ? error.message : "Could not queue the Plugin Hub action."); }
    finally { setBusy(false); }
  }

  async function refreshAction() {
    if (!client || !actionId) return;
    setBusy(true);
    try {
      const current = await client.getPluginActionStatus(deviceId.trim(), actionId);
      setStatus(current.state === "acknowledged" ? `Reader result: ${current.result ?? "unknown"}${current.resultCode ? ` (${current.resultCode})` : ""}.` :
        `Reader action state: ${current.state}. The reader may be offline or still processing.`);
    } catch (error) { setStatus(error instanceof Error ? error.message : "Could not refresh the action status."); }
    finally { setBusy(false); }
  }

  return <section className="plugin-hub-companion" aria-labelledby="plugin-hub-companion-title">
    <div className="device-directory-heading"><div><p className="eyebrow">AUTHENTICATED COMPANION</p><h3 id="plugin-hub-companion-title">Plugin Hub</h3></div>
      <span className="pill pill-muted">{ownerEnabled ? "Owner mode enabled" : "Not activated"}</span></div>
    <p className="quiet">This uses the same-origin Website session and the paired reader's scoped Plugin Hub route. The reader verifies its signed catalog and executes actions locally. It does not expose plugin code execution in this browser.</p>
    {!ownerEnabled && <p className="device-security-note" role="note"><strong>Owner provisioning is required.</strong> This site build has no authenticated relay configuration. Use the reader's own Plugins page or manual handoff until the same-origin HTTPS host, session authority and signed inventory provider are provisioned.</p>}
    <form className="plugin-hub-device-form" onSubmit={(event) => void loadInventory(event)}>
      <label><span className="field-label">Paired reader device ID</span><input value={deviceId} onChange={(event) => setDeviceId(event.target.value)} maxLength={32}
        pattern="[A-Za-z0-9._:-]{1,32}" autoCapitalize="none" autoCorrect="off" spellCheck={false} required disabled={!ownerEnabled || busy || client !== null} /></label>
      {!client && <button className="button button-primary" type="submit" disabled={!ownerEnabled || busy}>{busy ? "Working…" : "Load signed inventory"}</button>}
      {client && <button className="button button-secondary" type="button" disabled={busy} onClick={() => {
        setClient(null); setEntries([]); setSelectedId(""); setPermission(null); setActionId(""); setStatus("Select another owner-paired reader.");
      }}>Select another reader</button>}
    </form>
    {selected && <div className="plugin-hub-controls">
      <label><span className="field-label">Compatible plugin</span><select value={selectedId} onChange={(event) => setSelectedId(event.target.value)} disabled={busy}>
        {entries.map((entry) => <option key={`${entry.id}:${entry.version}:${entry.catalogSha256}`} value={entry.id}>{entry.id} · {entry.version}{typeof entry.installedState === "string" ? ` · ${entry.installedState}` : ""}</option>)}
      </select></label>
      <fieldset><legend>Plugin data permissions</legend>
        {capabilities.map((capability) => {
          const declared = selected.declaredCapabilities?.includes(capability) ?? false;
          const checked = permission?.capabilities.includes(capability) ?? false;
          return <label key={capability}><input type="checkbox" checked={checked} disabled={busy || !ownerEnabled || !declared || !permission}
            onChange={(event) => void savePermissions(event.target.checked ? [...(permission?.capabilities ?? []), capability] : (permission?.capabilities ?? []).filter((value) => value !== capability))} />
            {capability}{!declared && <small> · not declared by the signed inventory</small>}</label>;
        })}
      </fieldset>
      <div className="plugin-hub-actions" aria-label="Plugin Hub device actions">
        {(["install", "update", "enable", "disable", "remove"] as const).map((action) => <button key={action} className="button button-secondary" type="button"
          disabled={busy || !ownerEnabled} onClick={() => void queueAction(action)}>{action[0]!.toUpperCase() + action.slice(1)}</button>)}
      </div>
      {actionId && <button className="button button-secondary" type="button" disabled={busy} onClick={() => void refreshAction()}>Refresh action status</button>}
    </div>}
    {status && <p className="device-feedback" role="status">{status}</p>}
    <p className="quiet">Without an activated relay, keep using the built-in reader interface and manual transfer. No Windows Hub or paid cloud service is required.</p>
  </section>;
}
