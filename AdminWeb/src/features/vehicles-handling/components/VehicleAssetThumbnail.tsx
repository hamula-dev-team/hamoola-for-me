import { useState } from 'react';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { resolveVehicleAppIcon } from '../types/vehicles.types.ts';

export interface VehicleAssetThumbnailProps {
  imageUrl?: string | null;
  iconKey?: string | null;
  alt: string;
  size?: 'sm' | 'md';
}

/** Hybrid Tier-3 Studio WebP thumbnail with automatic local AppIcon fallback. */
export function VehicleAssetThumbnail({
  imageUrl,
  iconKey,
  alt,
  size = 'md',
}: VehicleAssetThumbnailProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const cleanUrl = imageUrl?.trim() || '';
  const showImage = Boolean(cleanUrl && cleanUrl !== failedUrl);
  const frameClass =
    size === 'sm' ? 'h-8 w-8 rounded-[9px]' : 'h-10 w-10 rounded-[10px]';

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden border border-line-subtle bg-primary-soft text-primary-text ${frameClass}`}
    >
      {showImage ? (
        <img
          src={cleanUrl}
          alt={alt}
          className="h-full w-full object-contain p-0.5"
          onError={() => setFailedUrl(cleanUrl)}
        />
      ) : (
        <AppIcon
          name={resolveVehicleAppIcon(iconKey)}
          size={size === 'sm' ? 'sm' : 'md'}
        />
      )}
    </div>
  );
}
