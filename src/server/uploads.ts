let _bucket: R2Bucket | undefined;

export function initUploads(bucket: R2Bucket) {
  _bucket = bucket;
}

export async function putUpload(key: string, data: ArrayBuffer | Uint8Array, contentType: string): Promise<void> {
  if (!_bucket) throw new Error("File storage is not configured");
  await _bucket.put(key, data, { httpMetadata: { contentType } });
}

export async function getUpload(key: string): Promise<ArrayBuffer | null> {
  if (!_bucket) return null;
  const obj = await _bucket.get(key);
  return obj ? obj.arrayBuffer() : null;
}

export async function deleteUpload(key: string): Promise<void> {
  await _bucket?.delete(key);
}

const TYPES = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;
export type SheetType = keyof typeof TYPES;

/** The largest sheet accepted, in bytes. */
export const MAX_SHEET = 20 * 1024 * 1024;

/** What a file really is, from its first bytes. The browser's word for it is
 *  not used: the file is served back from the app's own address. */
export function sheetType(bytes: Uint8Array): SheetType | null {
  const is = (offset: number, ...want: number[]) => want.every((b, i) => bytes[offset + i] === b);
  if (is(0, 0x25, 0x50, 0x44, 0x46)) return "application/pdf";
  if (is(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (is(0, 0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (is(0, 0x52, 0x49, 0x46, 0x46) && is(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp";
  return null;
}

export const sheetExtension = (type: SheetType) => TYPES[type];
