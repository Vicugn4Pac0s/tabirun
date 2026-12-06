"use client";

import { LoaderCircle, Trash2 } from "lucide-react";
import { useId, useRef } from "react";
import type { RouterOutputs } from "~/trpc/react";
import { Button } from "~/frontend/components/ui/button";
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
  const fileInput = useRef<HTMLInputElement>(null);
  const { data, error, refetch } = useRouteImagesQuery(routeId);
  const images = data?.images ?? initialImages;
  const maxImagesPerRoute = data?.maxImagesPerRoute ?? initialImageLimit;
  const remaining = Math.max(0, maxImagesPerRoute - images.length);
  const { isUploading, deletingId, addImages, removeImage } =
    useRouteImageActions(routeId);
  const isBusy = disabled || isUploading || deletingId !== null;
  const isAtLimit = remaining === 0;
  const canAddImages = !isBusy && !isAtLimit;

  return (
    <section aria-labelledby={headingId} className="space-y-4">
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
      {images.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          添付された画像はありません。
        </p>
      ) : (
        <ImageCarousel label="ルート画像">
          {images.map((image, index) => (
            <div key={image.id} className="relative">
              <ImageFrame url={image.url} alt={`ルート画像 ${index + 1}`} />
              <Button
                type="button"
                variant="destructiveOverlay"
                size="iconSm"
                className="absolute right-2 top-2"
                aria-label={`ルート画像 ${index + 1} を削除`}
                aria-busy={deletingId === image.id}
                disabled={isBusy}
                onClick={() => void removeImage(image.id)}
              >
                {deletingId === image.id ? (
                  <LoaderCircle
                    aria-hidden="true"
                    className="animate-spin motion-reduce:animate-none"
                  />
                ) : (
                  <Trash2 aria-hidden="true" />
                )}
              </Button>
            </div>
          ))}
        </ImageCarousel>
      )}
      <div className="space-y-2">
        <input
          ref={fileInput}
          type="file"
          aria-label="追加するルート画像"
          accept="image/jpeg,image/png,image/webp"
          multiple
          hidden
          disabled={!canAddImages}
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = "";
            void addImages(files, remaining);
          }}
        />
        <Button
          type="button"
          variant="outline"
          disabled={!canAddImages}
          onClick={() => fileInput.current?.click()}
        >
          画像を追加
        </Button>
        {isUploading ? (
          <p role="status" className="text-sm text-muted-foreground">
            画像を追加中...
          </p>
        ) : isAtLimit ? (
          <p className="text-sm text-muted-foreground">
            画像は{maxImagesPerRoute}枚まで追加できます。
          </p>
        ) : null}
      </div>
    </section>
  );
}
