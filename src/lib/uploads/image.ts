import sharp from 'sharp';

const formats: Record<string, string> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const maxBytes = 5 * 1024 * 1024;

export async function validateImage(value: FormDataEntryValue | null) {
  if (!(value instanceof File) || value.size < 12 || value.size > maxBytes || !Object.hasOwn(formats, value.type)) return null;

  try {
    const original = sharp(Buffer.from(await value.arrayBuffer()), { failOn: 'warning', limitInputPixels: 28_000_000 });
    const info = await original.metadata();
    if (info.format !== formats[value.type] || (info.pages ?? 1) !== 1) return null;
    const optimized = await original.rotate().resize({
      width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true,
    }).webp({ quality: 84 }).toBuffer();
    if (optimized.byteLength > maxBytes) return null;
    return { file: new File([new Uint8Array(optimized)], 'image.webp', { type: 'image/webp' }), extension: 'webp' };
  } catch {
    return null;
  }
}
