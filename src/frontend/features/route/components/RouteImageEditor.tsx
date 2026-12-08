"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { useId } from "react";
import type { RouterOutputs } from "~/trpc/react";
import { FileDropZone } from "~/frontend/components/app-ui/FileDropZone";
import { Button } from "~/frontend/components/ui/button";
import { IconButton } from "~/frontend/components/ui/IconButton";
import { useRouteImagesQuery } from "../api/useRouteImagesQuery";
import { useRouteImageActions } from "../hooks/useRouteImageActions";
import { ImageFrame } from "./ImageFrame";
import { ImageCarousel } from "./ImageCarousel";

type RouteImageEditorProps = {
  routeId: number;
  initialImages: RouterOutputs["route"]["getById"]["images"];
  initialImageLimit: number;
  disabled: boolean;
};

/** ルートに添付した画像と、追加・削除の操作を表示する。 */
export function RouteImageEditor({
  routeId,
  initialImages,
  initialImageLimit,
  disabled,
}: RouteImageEditorProps) {
  const headingId = useId();
  const { data, error, refetch } = useRouteImagesQuery(routeId);
  const images = data?.images ?? initialImages;
  const maxImagesPerRoute = data?.maxImagesPerRoute ?? initialImageLimit;
  const remaining = Math.max(0, maxImagesPerRoute - images.length);
  const { isUploading, deletingId, addImages, removeImage } =
    useRouteImageActions(routeId);
  const isBusy = disabled || isUploading || deletingId !== null;
  const isAtLimit = remaining === 0;

  return (
    <section
      aria-labelledby={headingId}
      className="space-y-4 border-y py-4 sm:py-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={headingId} className="text-lg font-semibold">
          ルート画像
        </h2>
        <span className="text-sm text-muted-foreground">
          {images.length} / {maxImagesPerRoute}枚
        </span>
      </div>
      {error && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-destructive">
            画像一覧を更新できませんでした。
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
          >
            再取得
          </Button>
        </div>
      )}
      {(!isAtLimit || isUploading) && (
        <FileDropZone
          inputLabel="追加するルート画像"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={disabled || deletingId !== null}
          loading={isUploading}
          onFilesSelected={(files) => {
            void addImages(files, remaining);
          }}
        >
          <ImagePlus aria-hidden="true" />
          画像を追加
        </FileDropZone>
      )}
      <ImageCarousel label="ルート画像">
        {images.map((image, index) => (
          <div key={image.id} className="relative">
            <ImageFrame
              url={image.url}
              alt={`ルート画像 ${index + 1}`}
              onImageLoadError={() => void refetch({ cancelRefetch: false })}
            />
            <IconButton
              icon={Trash2}
              variant="destructiveOverlay"
              size="sm"
              className="absolute right-2 top-2"
              aria-label={`ルート画像 ${index + 1} を削除`}
              loading={deletingId === image.id}
              disabled={isBusy}
              onClick={() => void removeImage(image.id)}
            />
          </div>
        ))}
      </ImageCarousel>
    </section>
  );
}
