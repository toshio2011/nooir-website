const shifts = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];
const constants = Array.from({ length: 64 }, (_, index) => Math.floor(Math.abs(Math.sin(index + 1)) * 0x1_0000_0000));

function md5(input: Uint8Array): Uint8Array {
  const byteLength = Math.ceil((input.length + 9) / 64) * 64;
  const bytes = new Uint8Array(byteLength);
  bytes.set(input);
  bytes[input.length] = 0x80;
  const bitLength = BigInt(input.length) * 8n;
  for (let index = 0; index < 8; index += 1) bytes[byteLength - 8 + index] = Number((bitLength >> BigInt(index * 8)) & 255n);

  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const words = new Uint32Array(16);
  const rotateLeft = (value: number, count: number) => (value << count) | (value >>> (32 - count));
  for (let block = 0; block < bytes.length; block += 64) {
    for (let word = 0; word < 16; word += 1) {
      const offset = block + word * 4;
      words[word] = bytes[offset]! | (bytes[offset + 1]! << 8) | (bytes[offset + 2]! << 16) | (bytes[offset + 3]! << 24);
    }
    let a = a0, b = b0, c = c0, d = d0;
    for (let index = 0; index < 64; index += 1) {
      let functionValue: number, wordIndex: number;
      if (index < 16) { functionValue = (b & c) | (~b & d); wordIndex = index; }
      else if (index < 32) { functionValue = (d & b) | (~d & c); wordIndex = (5 * index + 1) % 16; }
      else if (index < 48) { functionValue = b ^ c ^ d; wordIndex = (3 * index + 5) % 16; }
      else { functionValue = c ^ (b | ~d); wordIndex = (7 * index) % 16; }
      const previousD = d;
      d = c; c = b;
      const sum = (a + functionValue + constants[index]! + words[wordIndex]!) >>> 0;
      b = (b + rotateLeft(sum, shifts[index]!)) >>> 0;
      a = previousD;
    }
    a0 = (a0 + a) >>> 0; b0 = (b0 + b) >>> 0; c0 = (c0 + c) >>> 0; d0 = (d0 + d) >>> 0;
  }
  const digest = new Uint8Array(16);
  [a0, b0, c0, d0].forEach((word, wordIndex) => {
    for (let byte = 0; byte < 4; byte += 1) digest[wordIndex * 4 + byte] = (word >>> (byte * 8)) & 255;
  });
  digest[6] = (digest[6]! & 0x0f) | 0x30;
  digest[8] = (digest[8]! & 0x3f) | 0x80;
  const hex = Array.from(digest, (value) => value.toString(16).padStart(2, "0")).join("");
  return new TextEncoder().encode(`${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`);
}

/** Java UUID.nameUUIDFromBytes (MD5, UUID version 3) used by Hub EPUB 2 defaults. */
export function createHubNameUuid(value: string): string {
  return new TextDecoder().decode(md5(new TextEncoder().encode(value)));
}
