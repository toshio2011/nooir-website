import { useEffect, useMemo, useState } from "react";
import { WebsiteRelayContractClient, type PluginInventoryEntry, type PluginPermission } from "../devices/websiteRelayContractClient";
import { OwnerRelayBrowserSessionClient, type OwnerRelayBrowserSession } from "../devices/ownerRelayBrowserSession";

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
  const [session, setSession] = useState<OwnerRelayBrowserSession | null>(null);
  const [username, setUsername] = useState("");
  const [secret, setSecret] = useState("");
  const [sessionChecked, setSessionChecked] = useState(!ownerEnabled);
  const sessionClient = useMemo(() => ownerEnabled ? new OwnerRelayBrowserSessionClient(window.location.origin) : null, []);
  const selected = entries.find((entry) => entry.id === selectedId);
  const selectedClient = useMemo(() => client, [client]);

  useEffect(() => {
    if (!sessionClient) return;
    let active = true;
    void sessionClient.current().then((current) => { if (active) { setSession(current); setDeviceId(current.pairedDeviceIds[0] ?? ""); } })
      .catch(() => { if (active) setSession(null); }).finally(() => { if (active) setSessionChecked(true); });
    return () => { active = false; };
  }, [sessionClient]);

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

  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!sessionClient) return;
    setBusy(true); setStatus("Signing in to the private Website relay…");
    try {
      const current = await sessionClient.login(username.trim(), secret);
      setSession(current); setDeviceId(current.pairedDeviceIds[0] ?? ""); setSecret("");
      setStatus(current.pairedDeviceIds.length ? "Signed in. Choose a paired reader to continue." : "Signed in, but this session has no paired readers.");
    } catch (error) { setStatus(error instanceof Error ? error.message : "Owner login failed."); }
    finally { setBusy(false); }
  }

  async function logout() {
    if (!sessionClient) return;
    setBusy(true);
    try {
      const relayClient = new WebsiteRelayContractClient({ baseUrl: window.location.origin, enabled: true });
      await relayClient.revokeWebsiteSession();
      await sessionClient.logout();
      setSession(null); setClient(null); setEntries([]); setSelectedId(""); setPermission(null); setActionId(""); setDeviceId("");
      setStatus("Website session revoked; queued file grants and Plugin Hub actions were canceled.");
    } catch (error) { setStatus(error instanceof Error ? error.message : "Session revocation failed; the session remains active until expiry."); }
    finally { setBusy(false); }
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
      <span className="pill pill-muted">{!ownerEnabled ? "Not activated" : session ? "Signed in" : "Owner sign-in required"}</span></div>
    <p className="quiet">This uses a Secure same-origin Website session and the paired reader's scoped Plugin Hub route. The reader verifies its signed catalog and executes actions locally. It does not expose plugin code execution in this browser.</p>
    {!ownerEnabled && <p className="device-security-note" role="note"><strong>Owner provisioning is required.</strong> This site build has no authenticated relay configuration. Use the reader's own Plugins page or manual handoff until the private HTTPS relay is provisioned.</p>}
    {ownerEnabled && sessionChecked && !session && <form className="plugin-hub-device-form" onSubmit={(event) => void login(event)}>
      <label><span className="field-label">Owner username</span><input autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} maxLength={64} required disabled={busy} /></label>
      <label><span className="field-label">Owner relay login secret</span><input type="password" autoComplete="current-password" value={secret} onChange={(event) => setSecret(event.target.value)} maxLength={64} required disabled={busy} /></label>
      <button className="button button-primary" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in to private relay"}</button>
    </form>}
    {ownerEnabled && !sessionChecked && <p className="device-feedback" role="status">Checking the private Website session…</p>}
    {session && <div className="plugin-hub-device-form">
      <label><span className="field-label">Paired reader</span><select value={deviceId} onChange={(event) => { setDeviceId(event.target.value); setClient(null); setEntries([]); setSelectedId(""); setPermission(null); setActionId(""); }} disabled={busy || client !== null || !session.pairedDeviceIds.length}>
        {session.pairedDeviceIds.map((id) => <option key={id} value={id}>{id}</option>)}
      </select></label>
      <button className="button button-secondary" type="button" disabled={busy} onClick={() => void logout()}>Revoke Website session</button>
    </div>}
    {ownerEnabled && session && session.pairedDeviceIds.length === 0 && <p className="device-security-note" role="note">No paired devices are authorized for this Website owner session.</p>}
    <form className="plugin-hub-device-form" onSubmit={(event) => void loadInventory(event)}>
      {session && !client && <button className="button button-primary" type="submit" disabled={!ownerEnabled || busy || !deviceId}>{busy ? "Working…" : "Load signed inventory"}</button>}
      {!ownerEnabled && <button className="button button-primary" type="button" disabled>Load signed inventory</button>}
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
