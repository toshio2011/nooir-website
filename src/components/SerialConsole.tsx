import { useEffect, useRef, useState } from "react";
import { SERIAL_BAUD_RATES, appendBoundedSerialText, filterSerialLines, startReadOnlySerialConsole, type SerialConsolePort, type SerialConsoleSession } from "../installer/serialConsole";

type SerialApi = { requestPort(): Promise<SerialConsolePort> };

function serialApi(): SerialApi | undefined {
  if (typeof navigator === "undefined") return undefined;
  const api = (navigator as Navigator & { serial?: SerialApi }).serial;
  return typeof api?.requestPort === "function" ? api : undefined;
}

function saveLog(log: string) {
  const file = new Blob([log], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `nooir-serial-log-${new Date().toISOString().slice(0, 10)}.txt`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export default function SerialConsole() {
  const sessionRef = useRef<SerialConsoleSession | null>(null);
  const pausedRef = useRef(false);
  const mountedRef = useRef(true);
  const [connected, setConnected] = useState(false);
  const [paused, setPaused] = useState(false);
  const [baudRate, setBaudRate] = useState<number>(115_200);
  const [filter, setFilter] = useState("");
  const [log, setLog] = useState("");
  const [message, setMessage] = useState("");

  async function disconnect() {
    const session = sessionRef.current;
    sessionRef.current = null;
    if (session) await session.close();
    setConnected(false);
  }

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const session = sessionRef.current;
      sessionRef.current = null;
      void session?.close();
    };
  }, []);

  async function connect() {
    const api = serialApi();
    if (!api) {
      setMessage("Web Serial is unavailable in this browser. Use Chromium on a desktop computer for USB serial diagnostics.");
      return;
    }
    setMessage("Choose the reader's USB serial port.");
    try {
      const port = await api.requestPort();
      setLog("");
      pausedRef.current = false;
      setPaused(false);
      const session = await startReadOnlySerialConsole(port, baudRate, {
        onText: (text) => { if (mountedRef.current && !pausedRef.current) setLog((previous) => appendBoundedSerialText(previous, text)); },
        onError: (error) => { if (mountedRef.current) setMessage(`Serial stream stopped: ${error}`); },
        onDisconnect: () => {
          if (sessionRef.current === session) sessionRef.current = null;
          if (mountedRef.current) {
            setConnected(false);
            setMessage("Serial port closed or disconnected.");
          }
        },
      });
      sessionRef.current = session;
      setConnected(true);
      setMessage(`Listening at ${baudRate.toLocaleString()} baud. The console sends no commands.`);
      void session.done;
    } catch (error) {
      setConnected(false);
      setMessage(error instanceof Error ? error.message : "Could not open the serial port.");
    }
  }

  const visibleLog = filterSerialLines(log, filter);
  const supported = Boolean(serialApi());
  function togglePause() {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
  }
  return <details className="serial-console-card" onToggle={(event) => { if (!event.currentTarget.open && sessionRef.current) void disconnect(); }}>
    <summary>Read-only USB serial console <span>{connected ? "Connected" : supported ? "Desktop Chromium" : "Unavailable in this browser"}</span></summary>
    <div className="serial-console-body">
      <p>Opening a USB serial port can reset some readers. This console only reads and sanitizes output; it never sends commands or toggles reset lines. Logs stay in this page and are not stored in browser storage.</p>
      {!supported && <p className="serial-console-note" role="status">USB serial is not supported by this browser. iOS Safari and typical Android browsers cannot use this console.</p>}
      <div className="serial-console-controls">
        <label>Baud rate
          <select aria-label="Serial baud rate" value={baudRate} disabled={connected} onChange={(event) => setBaudRate(Number(event.target.value))}>
            {SERIAL_BAUD_RATES.map((rate) => <option key={rate} value={rate}>{rate.toLocaleString()}</option>)}
          </select>
        </label>
        {!connected
          ? <button type="button" className="button button-secondary" disabled={!supported} onClick={() => void connect()}>Connect receive-only</button>
          : <button type="button" className="button button-secondary" onClick={() => void disconnect()}>Disconnect</button>}
        <button type="button" className="button button-secondary" disabled={!connected} onClick={togglePause}>{paused ? "Resume capture" : "Pause capture"}</button>
        <label className="serial-console-filter">Filter lines
          <input aria-label="Filter serial log" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="e.g. ERROR" />
        </label>
        <button type="button" className="button button-secondary" disabled={!log} onClick={() => saveLog(log)}>Download sanitized log</button>
        <button type="button" className="button button-secondary" disabled={!log} onClick={() => setLog("")}>Clear</button>
      </div>
      {message && <p className="serial-console-status" role="status">{message}</p>}
      <pre className="serial-console-log" role="log" aria-label="Sanitized serial output" aria-live="off">{visibleLog || (connected ? paused ? "Capture paused. Incoming bytes are discarded until resumed." : "Waiting for serial output…" : "No log captured.")}</pre>
      <p className="serial-console-limit">Only the newest 200,000 characters are retained. Sensitive fields such as Wi-Fi names, passwords, serial identifiers and IP addresses are redacted before display or download; review the file before sharing.</p>
    </div>
  </details>;
}
