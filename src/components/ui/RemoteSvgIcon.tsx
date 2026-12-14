import type { ReactNode } from 'react';
import type { MediaAssetRef } from '../../types/cms';

interface RemoteSvgIconProps {
  asset: MediaAssetRef | null | undefined;
  useStorage: boolean;
  mode?: 'mask' | 'img';
  size?: number;
  className?: string;
  color?: string;
  fallback: ReactNode;
}

export function RemoteSvgIcon({
  asset,
  useStorage,
  mode = 'mask',
  size = 24,
  className,
  color = 'currentColor',
  fallback,
}: RemoteSvgIconProps) {
  if (useStorage && asset?.publicUrl) {
    if (mode === 'img') {
      return (
        <img
          src={asset.publicUrl}
          alt=""
          aria-hidden="true"
          width={size}
          height={size}
          className={className}
          style={{ width: `${size}px`, height: `${size}px`, display: 'block' }}
        />
      );
    }

    const maskUrl = `url("${asset.publicUrl}")`;
    return (
      <span
        aria-hidden="true"
        className={className}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          display: 'inline-block',
          flex: `0 0 ${size}px`,
          backgroundColor: color,
          WebkitMaskImage: maskUrl,
          maskImage: maskUrl,
          WebkitMaskRepeat: 'no-repeat',
          maskRepeat: 'no-repeat',
          WebkitMaskPosition: 'center',
          maskPosition: 'center',
          WebkitMaskSize: 'contain',
          maskSize: 'contain',
        }}
      />
    );
  }

  return <>{fallback}</>;
}
