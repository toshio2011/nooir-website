import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { discoverCrossPointPlugins, type CrossPointWebPlugin } from "../devices/crossPointPluginHost";
import { listLocalPlugins, removeLocalPlugin, saveLocalPlugin } from "../devices/localPluginStore";

type PluginMessage = { channel?: string; type?: string; name?: string; actions?: unknown; requestId?: string; result?: string; error?: string };
const encodeBase64 = (value: string) => {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  return btoa(binary);
};

function pluginFrameSource(plugin: CrossPointWebPlugin, channel: string): string {
  const pluginScript = encodeBase64(plugin.script);
  const assetMap = Object.fromEntries(plugin.assets.map((asset) => [asset.path, `data:${asset.mime};base64,${asset.base64}`]));
  const assets = encodeBase64(JSON.stringify(assetMap));
  const name = JSON.stringify(plugin.name);
  const path = JSON.stringify(`/plugins/${plugin.name}`);
  const c = JSON.stringify(channel);
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'"><style>body{margin:0;padding:12px;font:16px system-ui;color:#211f1b;background:#fbfaf6}button,input,textarea{font:inherit}#plugin-root{min-height:64px}</style></head><body><div id="plugin-root"></div><script>
const channel=${c}, name=${name}, dir=${path};
const decode=(data)=>new TextDecoder().decode(Uint8Array.from(atob(data),ch=>ch.charCodeAt(0)));
const assetMap=JSON.parse(decode(${JSON.stringify(assets)}));
const send=(type,more={})=>parent.postMessage({channel,type,...more},'*');
const actions=Object.create(null); let render=null;
const unavailable=()=>Promise.reject(new Error('This browser host has no approved live device API. Use the reader Web UI or manual file handoff.'));
const registerAction=(pluginName,action,fn)=>{if(pluginName!==name||typeof action!=='string'||!/^[A-Za-z0-9_-]{1,23}$/.test(action)||typeof fn!=='function')return;actions[action]=fn;send('actionRegistered',{name:action});};
window.CrossPoint={registerPlugin(fn){if(typeof fn==='function')render=fn;},registerAction};
const api={name,dir,relay:unavailable,crypto:unavailable,writeFile:unavailable,fetchToSd:unavailable,pluginFile(path){if(typeof path!=='string'||path.includes('..')||path.startsWith('/'))return '';return assetMap[path]||'';},registerAction:(action,fn)=>registerAction(name,action,fn)};
window.addEventListener('message',async event=>{const m=event.data;if(!m||m.channel!==channel)return;if(m.type==='hostReady'){send('ready',{actions:Object.keys(actions)});return;}if(m.type!=='runAction'||typeof m.requestId!=='string'||typeof m.name!=='string')return;const fn=actions[m.name];try{if(!fn)throw new Error('Unknown plugin action.');const result=(await fn(m.args||{}))||{};const json=JSON.stringify(result);if(typeof json!=='string'||new TextEncoder().encode(json).byteLength>8192)throw new Error('Plugin action result exceeded 8 KiB.');send('actionResult',{requestId:m.requestId,result:json});}catch(error){send('actionError',{requestId:m.requestId,error:String(error&&error.message||error).slice(0,240)});}});
try{const script=document.createElement('script');script.textContent=decode(${JSON.stringify(pluginScript)});document.body.appendChild(script);if(typeof render!=='function')throw new Error('plugin.js did not call CrossPoint.registerPlugin.');render(document.getElementById('plugin-root'),api);send('ready',{actions:Object.keys(actions)});}catch(error){send('runtimeError',{error:String(error&&error.message||error).slice(0,240)});}
</script></body></html>`;
}

export default function CrossPointPluginHost() {
  const [plugins, setPlugins] = useState<CrossPointWebPlugin[]>([]);
  const [savedPlugins, setSavedPlugins] = useState<CrossPointWebPlugin[]>([]);
  const [selectedName, setSelectedName] = useState("");
  const [actions, setActions] = useState<string[]>([]);
  const [argsJson, setArgsJson] = useState("{}");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [storageBusy, setStorageBusy] = useState(false);
  const [restartCount, setRestartCount] = useState(0);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const requestRef = useRef(0);
  const timeoutRef = useRef<number | null>(null);
  const plugin = plugins.find((item) => item.name === selectedName) ?? savedPlugins.find((item) => item.name === selectedName) ?? null;
  const savedPlugin = savedPlugins.find((item) => item.name === selectedName);
  const pluginSaved = Boolean(plugin && savedPlugin && JSON.stringify(plugin) === JSON.stringify(savedPlugin));
  const channel = useMemo(() => Array.from(crypto.getRandomValues(new Uint8Array(16)), (value) => value.toString(16).padStart(2, "0")).join(""), [selectedName, restartCount]);
  const frame = useMemo(() => plugin ? pluginFrameSource(plugin, channel) : "", [plugin, channel]);

  useEffect(() => {
    let active = true;
    void listLocalPlugins().then((items) => {
      if (!active) return;
      setSavedPlugins(items);
      setSelectedName((current) => current || items[0]?.name || "");
      if (items.length) setMessage(`Restored ${items.length} plugin${items.length === 1 ? "" : "s"} saved in this browser.`);
    }).catch((error: unknown) => {
      if (active) setMessage(error instanceof Error ? `Local plugin storage unavailable: ${error.message}` : "Local plugin storage unavailable.");
    });
    return () => { active = false; };
  }, []);

  async function chooseFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    event.target.value = "";
    setMessage(""); setActions([]); setPlugins([]); setSelectedName("");
    if (!files.length) return;
    try {
      const found = await discoverCrossPointPlugins(files);
      if (!found.length) throw new Error("No CrossPoint plugin.js file was found in the selected files.");
      setPlugins(found); setSelectedName(found[0]!.name);
      setMessage(`Found ${found.length} browser plugin${found.length === 1 ? "" : "s"}.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not read selected plugin files."); }
  }

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as PluginMessage;
      if (event.source !== frameRef.current?.contentWindow || event.origin !== "null" || data?.channel !== channel) return;
      if (data.type === "actionRegistered" && typeof data.name === "string" && /^[A-Za-z0-9_-]{1,23}$/.test(data.name)) setActions((old) => old.includes(data.name!) ? old : [...old, data.name!].slice(0, 32));
      else if (data.type === "ready") {
        if (Array.isArray(data.actions)) setActions(data.actions.filter((name): name is string => typeof name === "string" && /^[A-Za-z0-9_-]{1,23}$/.test(name)).slice(0, 32));
        setMessage("Plugin UI loaded in an isolated browser frame. Device APIs are unavailable.");
      }
      else if (data.type === "runtimeError") setMessage(`Plugin failed: ${data.error ?? "unknown error"}`);
      else if ((data.type === "actionResult" || data.type === "actionError") && typeof data.requestId === "string" && Number(data.requestId) === requestRef.current) {
        if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
        setBusy(false);
        setMessage(data.type === "actionResult" ? `Local action result: ${data.result ?? "{}"}` : `Local action failed: ${data.error ?? "unknown error"}`);
      }
    };
    window.addEventListener("message", onMessage);
    return () => { window.removeEventListener("message", onMessage); if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current); };
  }, [channel]);

  function runAction(name: string) {
    let args: unknown;
    if (new TextEncoder().encode(argsJson).byteLength > 8192) { setMessage("Action arguments exceed the 8 KiB local limit."); return; }
    try { args = JSON.parse(argsJson); if (!args || typeof args !== "object" || Array.isArray(args)) throw new Error(); }
    catch { setMessage("Action arguments must be a JSON object."); return; }
    const requestId = ++requestRef.current;
    setBusy(true); setMessage("Running this action in the selected local plugin.");
    frameRef.current?.contentWindow?.postMessage({ channel, type: "runAction", requestId: String(requestId), name, args }, "*");
    if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => { if (requestRef.current === requestId) { setBusy(false); setMessage("The plugin did not finish its action within 15 seconds. Restart the plugin before trying again."); } }, 15_000);
  }

  function restartPlugin() {
    if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
    setBusy(false); setActions([]); setMessage("Restarting the isolated plugin frame.");
    setRestartCount((count) => count + 1);
  }

  async function savePlugin() {
    if (!plugin) return;
    setStorageBusy(true);
    try {
      await saveLocalPlugin(plugin);
      setSavedPlugins((current) => [...current.filter((item) => item.name !== plugin.name), plugin]);
      setMessage(`${plugin.title} is saved in this browser for offline use.`);
    } catch (error) { setMessage(error instanceof Error ? `Could not save plugin: ${error.message}` : "Could not save the plugin in this browser."); }
    finally { setStorageBusy(false); }
  }

  async function forgetPlugin() {
    if (!plugin) return;
    setStorageBusy(true);
    try {
      await removeLocalPlugin(plugin.name);
      setSavedPlugins((current) => current.filter((item) => item.name !== plugin.name));
      setMessage(plugins.some((item) => item.name === plugin.name)
        ? `Saved copy removed. The currently imported ${plugin.title} remains available until this page closes.`
        : `${plugin.title} was removed from this browser.`);
    } catch (error) { setMessage(error instanceof Error ? `Could not remove plugin: ${error.message}` : "Could not remove the saved plugin."); }
    finally { setStorageBusy(false); }
  }

  return <section className="crosspoint-plugin-host" aria-label="CrossPoint-compatible web plugin host">
    <div className="device-directory-heading"><div><p className="eyebrow">LOCAL COMPANION</p><h3>CrossPoint web plugins</h3></div><span className="pill pill-muted">No device connection</span></div>
    <p className="quiet">Choose a CrossPoint plugin folder or its plugin.js and assets. The script runs in a sandboxed frame with networking disabled. Relay, device crypto and SD file methods require a separately accepted authenticated host and are unavailable here.</p>
    <label className="plugin-file-picker">Select local plugin files<input type="file" multiple accept=".js,.json,.md,.txt,.png,.jpg,.jpeg,.gif,.webp,.svg" onChange={chooseFiles} /></label>
    {(plugins.length > 0 || savedPlugins.length > 0) && <label className="plugin-choice">Plugin<select value={selectedName} onChange={(event) => { setSelectedName(event.target.value); setActions([]); setMessage(""); }}>
      {[...plugins, ...savedPlugins.filter((item) => !plugins.some((local) => local.name === item.name))].map((item) => {
        const saved = savedPlugins.find((entry) => entry.name === item.name);
        const state = !saved ? "imported" : JSON.stringify(item) === JSON.stringify(saved) ? "saved here" : "update available";
        return <option key={item.name} value={item.name}>{item.title} · {state}{item.description ? ` — ${item.description}` : ""}</option>;
      })}
    </select></label>}
      {plugin && <>
      <iframe ref={frameRef} key={`${plugin.name}:${channel}`} title={`${plugin.title} local plugin`} sandbox="allow-scripts" srcDoc={frame} onLoad={() => frameRef.current?.contentWindow?.postMessage({ channel, type: "hostReady" }, "*")} />
      <div className="plugin-library-actions">
        {!savedPlugin && <button className="button button-secondary" type="button" disabled={storageBusy} onClick={() => void savePlugin()}>Save in this browser</button>}
        {savedPlugin && !pluginSaved && <button className="button button-secondary" type="button" disabled={storageBusy} onClick={() => void savePlugin()}>Update saved plugin</button>}
        {savedPlugin && <button className="button button-secondary" type="button" disabled={storageBusy} onClick={() => void forgetPlugin()}>Remove saved plugin</button>}
        <button className="button button-secondary" type="button" onClick={restartPlugin}>Restart plugin</button>
      </div>
      {actions.length > 0 && <div className="plugin-actions"><label>Action arguments (JSON object)<textarea rows={3} value={argsJson} onChange={(event) => setArgsJson(event.target.value)} /></label>
        {actions.map((action) => <button key={action} className="button button-secondary" type="button" disabled={busy} onClick={() => runAction(action)}>Run {action}</button>)}</div>}
    </>}
    {message && <p className="device-feedback" role="status">{message}</p>}
    <p className="quiet">Only run plugin code you trust. Imports stay temporary unless you choose “Save in this browser”; saved plugin bytes remain in this browser’s local IndexedDB for offline use and are never uploaded. Use the reader’s own Plugins page for full CrossPoint device APIs.</p>
  </section>;
}
