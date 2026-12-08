"use client";

import Image from "next/image";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";

type ImageFrameProps = {
  url: string | null;
  alt: string;
  fallback?: ReactNode;
  aspectRatio?: CSSProperties["aspectRatio"];
  onImageLoadError?: () => void;
};

/** 既定では4:3の枠で画像を表示する。縦長は全体を収め、画像が表示できない場合はfallbackを使う。 */
export function ImageFrame({
  url,
  alt,
  fallback,
  aspectRatio = "4 / 3",
  onImageLoadError,
}: ImageFrameProps) {
  const [isPortrait, setIsPortrait] = useState(false);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const requestedRetry = useRef(false);

  return (
    <div className="relative overflow-hidden bg-muted" style={{ aspectRatio }}>
      {url && url !== failedUrl ? (
        <Image
          src={url}
          alt={alt}
          fill
          unoptimized
          className={isPortrait ? "object-contain" : "object-cover"}
          onError={() => {
            setFailedUrl(url);
            if (!requestedRetry.current && onImageLoadError) {
              requestedRetry.current = true;
              onImageLoadError();
            }
          }}
          onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => {
            requestedRetry.current = false;
            setIsPortrait(naturalWidth < naturalHeight);
          }}
        />
      ) : (
        (fallback ?? (
          <span className="flex h-full items-center justify-center p-2 text-center text-sm text-muted-foreground">
            画像を表示できません
          </span>
        ))
      )}
    </div>
  );
}
