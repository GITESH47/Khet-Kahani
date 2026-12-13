import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const outputDirectory = resolve('public/optimized');
const assets = [
  { name: 'logo', source: 'public/branding/logo.png', width: 144, height: 144, fit: 'cover', position: 'centre', lossless: true },
  { name: 'founder', source: 'public/branding/founder.jpeg', width: 384, height: 384, fit: 'cover', position: 'north', quality: 82 },
  { name: 'co-founder', source: 'public/branding/co-founder.jpeg', width: 384, height: 384, fit: 'cover', position: 'north', quality: 82 },
  { name: 'farm-field', source: 'public/images/indian-farm-field.jpg', width: 1280, height: 853, fit: 'cover', position: 'centre', quality: 78 },
];

await mkdir(outputDirectory, { recursive: true });

for (const asset of assets) {
  const buffer = await sharp(resolve(asset.source))
    .resize(asset.width, asset.height, { fit: asset.fit, position: asset.position, withoutEnlargement: true })
    .webp(asset.lossless ? { lossless: true, effort: 6 } : { quality: asset.quality, effort: 6, smartSubsample: true })
    .toBuffer();
  const digest = createHash('sha256').update(buffer).digest('hex').slice(0, 12);
  const fileName = `${asset.name}.${digest}.webp`;
  await writeFile(join(outputDirectory, fileName), buffer);
  console.info(`${asset.source}: ${buffer.length} bytes -> /optimized/${fileName}`);
}
