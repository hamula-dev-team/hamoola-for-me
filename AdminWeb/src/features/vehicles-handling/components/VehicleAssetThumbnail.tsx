import { useState } from 'react';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { resolveVehicleAppIcon } from '../types/vehicles.types.ts';

export interface VehicleAssetThumbnailProps {
  imageUrl?: string | null;
  iconKey?: string | null;
  alt: string;
}

/** Hybrid Studio Asset Thumbnail: renders optional clean photo/WebP if valid, gracefully falling back to local monoline AppIcon. */
export function VehicleAssetThumbnail({
  imageUrl,
  iconKey,
  alt,
}: VehicleAssetThumbnailProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const trimmedUrl = imageUrl?.trim() ?? '';
  const showImage = Boolean(trimmedUrl) && failedUrl !== trimmedUrl;
  const fallbackIcon = resolveVehicleAppIcon(iconKey, 'truck');

  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-line-subtle bg-primary-soft/60 text-primary-text">
      {showImage ? (
        <img
          src={trimmedUrl}
          alt={alt}
          loading="lazy"
          onError={() => setFailedUrl(trimmedUrl)}
          className="h-full w-full object-contain p-1"
        />
      ) : (
        <AppIcon name={fallbackIcon} size="md" />
      )}
    </div>
  );
}
