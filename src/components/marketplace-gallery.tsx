import Image from 'next/image';
import type { GalleryPhoto } from '@/lib/uploads/gallery';

export function MarketplaceGallery({ photos, label }: { photos: GalleryPhoto[]; label: string }) {
  if (!photos.length) return null;
  return <ul className="mt-3 grid grid-cols-2 gap-2">
    {photos.map((photo) => <li key={photo.id}>
      <a href={`/media/gallery/${photo.id}`} target="_blank" rel="noreferrer" aria-label={label}>
        <Image src={`/media/gallery/${photo.id}`} alt="" width={160} height={120} unoptimized className="aspect-[4/3] w-full rounded-lg object-cover" />
      </a>
    </li>)}
  </ul>;
}
