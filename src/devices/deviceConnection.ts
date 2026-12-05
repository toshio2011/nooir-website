export type FirmwareProfileId = "folio-nooir" | "crosspoint" | "crossink" | "unknown";

export type DeviceCapability =
  | "status.read" | "files.read" | "files.write" | "library.recent.read" | "book.metadata.override"
  | "reading.state.update" | "reading.stats.read" | "reading.stats.export" | "todo.read" | "todo.write"
  | "settings.read" | "settings.write" | "fonts.read" | "fonts.write" | "statusbar.settings" | "firmware.ui.open";

export type FirmwarePage = {
  label: string;
  path: string;
};

export type FirmwareProfile = {
  id: FirmwareProfileId;
  label: string;
  statusIdentity: string;
  capabilities: readonly DeviceCapability[];
  pages: readonly FirmwarePage[];
  knownCapabilities: readonly string[];
  limitation: string;
};

export const firmwareProfiles: readonly FirmwareProfile[] = [
  {
    id: "folio-nooir",
    label: "Folio Nooir",
    statusIdentity: "Current status response omits a stable firmwareFamily field; selecting this profile does not identify the running firmware.",
    capabilities: ["status.read", "files.read", "files.write", "library.recent.read", "book.metadata.override", "reading.state.update", "reading.stats.read", "reading.stats.export", "todo.read", "todo.write", "settings.read", "settings.write", "fonts.read", "fonts.write"],
    pages: [
      { label: "Files", path: "/files" }, { label: "Bookshelf", path: "/library" },
      { label: "Reading stats", path: "/stats" }, { label: "Settings", path: "/settings" },
      { label: "Fonts", path: "/fonts" }, { label: "To-Do", path: "/todo" },
    ],
    knownCapabilities: ["Files and WebDAV", "Reader settings and fonts", "Nooir bookshelf metadata and reading state", "Reading statistics and To-Do"],
    limitation: "The hosted website does not call these local HTTP APIs. Use the firmware's own pages until a secure, accepted device connection route exists.",
  },
  {
    id: "crosspoint",
    label: "CrossPoint Reader",
    statusIdentity: "Status may report firmwareFamily=crosspoint; this is a protocol hint, not authenticated hardware identity.",
    capabilities: ["status.read", "files.read", "files.write", "settings.read", "settings.write", "fonts.read", "fonts.write"],
    pages: [{ label: "Files", path: "/files" }, { label: "Settings", path: "/settings" }, { label: "Fonts", path: "/fonts" }],
    knownCapabilities: ["Files and WebDAV", "Reader settings, Wi-Fi and OPDS", "Fonts and WebSocket file upload"],
    limitation: "No matching Folio bookshelf, journal or book-metadata API was found in the audited web-server routes.",
  },
  {
    id: "crossink",
    label: "CrossInk",
    statusIdentity: "Audited source also reports firmwareFamily=crosspoint; the status field does not distinguish CrossInk from CrossPoint.",
    capabilities: ["status.read", "files.read", "files.write", "settings.read", "settings.write", "fonts.read", "fonts.write", "statusbar.settings"],
    pages: [{ label: "Files", path: "/files" }, { label: "Settings", path: "/settings" }, { label: "Fonts", path: "/fonts" }],
    knownCapabilities: ["Files and WebDAV", "Reader settings and status-bar settings", "Fonts and WebSocket file upload"],
    limitation: "No matching Folio bookshelf, journal or book-metadata API was found in the audited web-server routes.",
  },
  {
    id: "unknown",
    label: "Other / not sure",
    statusIdentity: "Unknown. Do not infer firmware or device identity from a processor name or a user-selected profile.",
    capabilities: ["firmware.ui.open"],
    pages: [{ label: "Device home", path: "/" }],
    knownCapabilities: ["Firmware-owned web UI, if available"],
    limitation: "Only open a device address shown by the reader and inspect its own interface.",
  },
];

export type SavedDevice = {
  id: string;
  label: string;
  address: string;
  profileId: FirmwareProfileId;
  addedAt: number;
};

export const SAVED_DEVICE_STORAGE_KEY = "nooir-device-addresses-v1";
export const MAX_SAVED_DEVICES = 12;

const profileIds = new Set<FirmwareProfileId>(firmwareProfiles.map((profile) => profile.id));
const ipv4Pattern = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const hostnamePattern = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))*\.?$/i;

function isPrivateIpv4(host: string): boolean {
  const match = host.match(ipv4Pattern);
  if (!match) return false;
  const parts = match.slice(1).map(Number);
  if (parts.some((part) => part < 0 || part > 255)) return false;
  const [a, b] = parts as [number, number, number, number];
  return a === 10 || a === 127 || a === 169 && b === 254 || a === 192 && b === 168 || a === 172 && b >= 16 && b <= 31;
}

/** Accept only a reader host, never a URL path, credential, arbitrary port or HTTPS downgrade. */
export function normalizeReaderAddress(input: string): string {
  const raw = input.trim();
  if (!raw) throw new Error("Enter the reader's IP address or local hostname.");
  if (/^https:\/\//i.test(raw) || /^[a-z][a-z\d+.-]*:\/\//i.test(raw) && !/^http:\/\//i.test(raw)) {
    throw new Error("The reader web server uses local HTTP. Enter its address only; HTTPS is not supported by the audited firmware server.");
  }

  let hostInput = raw.replace(/^http:\/\//i, "");
  if (hostInput.endsWith("/")) hostInput = hostInput.slice(0, -1);
  if (/[/?#@]/.test(hostInput)) throw new Error("Enter only an IP address or hostname, without a path, query, or credentials.");

  let url: URL;
  try { url = new URL(`http://${hostInput}`); }
  catch { throw new Error("That does not look like a reader IP address or hostname."); }
  if (!url.hostname || url.username || url.password || url.search || url.hash || url.pathname !== "/" || url.port && url.port !== "80") {
    throw new Error("Enter only the reader's host name or address (the reader uses port 80).");
  }

  const host = url.hostname.replace(/\.$/, "").toLowerCase();
  const ipv4 = host.match(ipv4Pattern);
  if (ipv4) {
    if (!isPrivateIpv4(host)) throw new Error("Use a private/local reader IP address, not a public internet address.");
    return host;
  }
  const localName = host === "localhost" || !host.includes(".") || /\.(?:local|lan|home\.arpa)$/.test(host);
  if (!hostnamePattern.test(host) || host.includes(":") || !localName) {
    throw new Error("Use a private reader IP or local hostname such as reader.local or reader.home.arpa.");
  }
  return host;
}

export function createSavedDevice(input: {
  address: string;
  label: string;
  profileId: FirmwareProfileId;
  addedAt?: number;
}): SavedDevice {
  const address = normalizeReaderAddress(input.address);
  const label = input.label.trim().replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 56);
  if (!label) throw new Error("Give this reader a short name.");
  if (!profileIds.has(input.profileId)) throw new Error("Choose a known firmware profile.");
  return { id: address, address, label, profileId: input.profileId, addedAt: input.addedAt ?? Date.now() };
}

type StorageLike = Pick<Storage, "getItem" | "setItem">;

export function loadSavedDevices(storage: StorageLike): SavedDevice[] {
  try {
    const value: unknown = JSON.parse(storage.getItem(SAVED_DEVICE_STORAGE_KEY) ?? "[]");
    if (!Array.isArray(value)) return [];
    const records: SavedDevice[] = [];
    for (const item of value.slice(0, MAX_SAVED_DEVICES)) {
      if (!item || typeof item !== "object") continue;
      const candidate = item as Partial<SavedDevice>;
      if (typeof candidate.address !== "string" || typeof candidate.label !== "string" ||
          typeof candidate.profileId !== "string" || !profileIds.has(candidate.profileId as FirmwareProfileId)) continue;
      try {
        const record = createSavedDevice({
          address: candidate.address,
          label: candidate.label,
          profileId: candidate.profileId as FirmwareProfileId,
          addedAt: typeof candidate.addedAt === "number" && Number.isFinite(candidate.addedAt) ? candidate.addedAt : 0,
        });
        if (!records.some((existing) => existing.address === record.address)) records.push(record);
      } catch { /* Drop stale or malformed saved entries. */ }
    }
    return records;
  } catch { return []; }
}

export function saveDevices(devices: readonly SavedDevice[], storage: StorageLike): void {
  storage.setItem(SAVED_DEVICE_STORAGE_KEY, JSON.stringify(devices.slice(0, MAX_SAVED_DEVICES)));
}

export type DeviceFileEntry = {
  name: string;
  path: string;
  sizeBytes: number;
  directory: boolean;
};

export type DeviceSnapshot = {
  simulated: true;
  label: string;
  firmwareVersion: string;
  hardware: string;
  network: string;
  rssiDbm: number;
  batteryPercent: number;
  storageTotalBytes: number;
  storageFreeBytes: number;
  capabilities: readonly DeviceCapability[];
};

export interface DeviceAdapter {
  readonly id: string;
  readonly profileId: FirmwareProfileId;
  readonly capabilities: readonly DeviceCapability[];
  connect(): Promise<DeviceSnapshot>;
  listFiles(path: string): Promise<readonly DeviceFileEntry[]>;
}

/** A strictly local fixture adapter. It makes no fetch, WebSocket, WebDAV, or device request. */
export const demoDeviceAdapter: DeviceAdapter = {
  id: "synthetic-reader-demo",
  profileId: "folio-nooir",
  capabilities: firmwareProfiles[0]!.capabilities,
  async connect() {
    await Promise.resolve();
    return {
      simulated: true,
      label: "Synthetic XTEINK X4 reader",
      firmwareVersion: "1.6.x · synthetic",
      hardware: "XTEINK X4 · demo fixture",
      network: "Demo network · no device connection",
      rssiDbm: -48,
      batteryPercent: 73,
      storageTotalBytes: 8 * 1024 * 1024 * 1024,
      storageFreeBytes: 5 * 1024 * 1024 * 1024,
      capabilities: firmwareProfiles[0]!.capabilities,
    };
  },
  async listFiles(path) {
    await Promise.resolve();
    if (path !== "/" && path !== "/Books") return [];
    if (path === "/") return [{ name: "Books", path: "/Books", sizeBytes: 0, directory: true }];
    return [
      { name: "Synthetic Sample.epub", path: "/Books/Synthetic Sample.epub", sizeBytes: 16384, directory: false },
      { name: "Comics", path: "/Books/Comics", sizeBytes: 0, directory: true },
    ];
  },
};
