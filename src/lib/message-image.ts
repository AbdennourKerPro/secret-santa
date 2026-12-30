/** Hard limit on the server. Stays under the 1 MB body limit of Server Actions. */
export const MAX_IMAGE_BYTES = 800_000;

/** Reads the dimensions from a JPEG's frame header, or returns null when the bytes are not a usable JPEG. */
export function jpegSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let at = 2;
  while (at + 9 <= bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    if (marker === 0xff) { // padding before a marker
      at += 1;
      continue;
    }
    // SOF0 to SOF15 hold the size, except DHT (c4), JPG (c8) and DAC (cc) which share the range.
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      const height = (bytes[at + 5] << 8) | bytes[at + 6];
      const width = (bytes[at + 7] << 8) | bytes[at + 8];
      return width && height ? { width, height } : null;
    }
    const length = (bytes[at + 2] << 8) | bytes[at + 3];
    if (length < 2) return null;
    at += 2 + length;
  }
  return null;
}
