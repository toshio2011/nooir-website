import { deflateRaw } from "pako";

export type HubZipMember = {
  name: string;
  bytes: Uint8Array;
  /** The first EPUB member is stored; all Hub archive entries use raw DEFLATE otherwise. */
  method?: "STORE" | "DEFLATE";
};

type EncodedMember = {
  name: Uint8Array;
  bytes: Uint8Array;
  compressed: Uint8Array;
  method: 0 | 8;
  crc: number;
  flags: number;
  offset: number;
};

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit += 1) crc = (crc & 1) ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  return crc >>> 0;
});
const UTF8 = new TextEncoder();
const MAX_ZIP32_VALUE = 0xffffffff;

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function write16(target: Uint8Array, offset: number, value: number): void {
  target[offset] = value & 0xff;
  target[offset + 1] = value >>> 8;
}

function write32(target: Uint8Array, offset: number, value: number): void {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
  target[offset + 2] = (value >>> 16) & 0xff;
  target[offset + 3] = (value >>> 24) & 0xff;
}

function dosTimestamp(date: Date): { time: number; day: number } {
  const year = Math.max(1980, Math.min(2107, date.getFullYear()));
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    day: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

function join(parts: readonly Uint8Array[], length: number): Uint8Array {
  if (length > MAX_ZIP32_VALUE) throw new Error("Archive exceeds the supported ZIP32 size limit.");
  const result = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.byteLength;
  }
  return result;
}

/**
 * Builds the Hub-compatible ZIP framing used by Java ZipOutputStream: DEFLATE
 * entries carry a 16-byte data descriptor; explicitly stored EPUB mimetype
 * entries carry their CRC and sizes in the local header and no descriptor.
 */
export function writeHubZip(members: readonly HubZipMember[], level = 6, mtime = new Date(2020, 0, 1)): Uint8Array {
  if (!Number.isInteger(level) || level < 0 || level > 9) throw new Error("ZIP DEFLATE level must be an integer from 0 through 9.");
  if (members.length === 0) throw new Error("At least one ZIP member is required.");
  if (members.length > 0xffff) throw new Error("ZIP member count exceeds the ZIP32 limit.");

  const timestamp = dosTimestamp(mtime);
  const encoded: EncodedMember[] = [];
  const names = new Set<string>();
  const localParts: Uint8Array[] = [];
  let localLength = 0;

  for (const member of members) {
    if (names.has(member.name)) throw new Error(`Duplicate ZIP member name: ${member.name}`);
    names.add(member.name);
    const name = UTF8.encode(member.name);
    if (!name.length || name.length > 0xffff) throw new Error("ZIP member names must contain 1 through 65535 UTF-8 bytes.");
    const method = member.method === "STORE" ? 0 : 8;
    const bytes = member.bytes;
    if (bytes.byteLength > MAX_ZIP32_VALUE) throw new Error("ZIP member exceeds the supported ZIP32 size limit.");
    const compressed = method === 0 ? bytes : deflateRaw(bytes, { level });
    if (compressed.byteLength > MAX_ZIP32_VALUE) {
      throw new Error("ZIP member exceeds the supported ZIP32 size limit.");
    }
    const flags = (name.byteLength === member.name.length ? 0 : 0x0800) | (method === 8 ? 0x0008 : 0);
    const crc = crc32(bytes);
    const offset = localLength;
    const local = new Uint8Array(30 + name.byteLength);
    write32(local, 0, 0x04034b50);
    write16(local, 4, 20);
    write16(local, 6, flags);
    write16(local, 8, method);
    write16(local, 10, timestamp.time);
    write16(local, 12, timestamp.day);
    if (method === 0) {
      write32(local, 14, crc);
      write32(local, 18, compressed.byteLength);
      write32(local, 22, bytes.byteLength);
    }
    write16(local, 26, name.byteLength);
    local.set(name, 30);
    localParts.push(local, compressed);
    localLength += local.byteLength + compressed.byteLength;

    if (method === 8) {
      const descriptor = new Uint8Array(16);
      write32(descriptor, 0, 0x08074b50);
      write32(descriptor, 4, crc);
      write32(descriptor, 8, compressed.byteLength);
      write32(descriptor, 12, bytes.byteLength);
      localParts.push(descriptor);
      localLength += descriptor.byteLength;
    }
    if (localLength > MAX_ZIP32_VALUE) throw new Error("Archive exceeds the supported ZIP32 size limit.");
    encoded.push({ name, bytes, compressed, method, crc, flags, offset });
  }

  const centralParts: Uint8Array[] = [];
  let centralLength = 0;
  for (const member of encoded) {
    const central = new Uint8Array(46 + member.name.byteLength);
    write32(central, 0, 0x02014b50);
    write16(central, 4, 20);
    write16(central, 6, 20);
    write16(central, 8, member.flags);
    write16(central, 10, member.method);
    write16(central, 12, timestamp.time);
    write16(central, 14, timestamp.day);
    write32(central, 16, member.crc);
    write32(central, 20, member.compressed.byteLength);
    write32(central, 24, member.bytes.byteLength);
    write16(central, 28, member.name.byteLength);
    write32(central, 42, member.offset);
    central.set(member.name, 46);
    centralParts.push(central);
    centralLength += central.byteLength;
  }
  const end = new Uint8Array(22);
  write32(end, 0, 0x06054b50);
  write16(end, 8, members.length);
  write16(end, 10, members.length);
  write32(end, 12, centralLength);
  write32(end, 16, localLength);
  return join([...localParts, ...centralParts, end], localLength + centralLength + end.byteLength);
}
