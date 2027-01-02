"use client";

import Link from "next/link";
import type { RouterOutputs } from "~/trpc/react";
import { ROUTE_DISTANCE_CATEGORY_LABELS } from "../constants";
import { ImageFrame } from "./ImageFrame";

type RouteCardProps = {
  route: Pick<
    RouterOutputs["route"]["getByUser"][number],
    "id" | "title" | "distanceCategory" | "thumbnailUrl"
  >;
  onThumbnailLoadError?: () => void;
};

/** サムネイル・名前・距離区分の目安を表示し、詳細へ進む。 */
export function RouteCard({ route, onThumbnailLoadError }: RouteCardProps) {
  return (
    <Link
      href={`/routes/${route.id}`}
      className="block h-full min-w-0 rounded-lg text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
      <div className="overflow-hidden rounded-lg">
        <ImageFrame
          url={route.thumbnailUrl}
          alt=""
          onImageLoadError={onThumbnailLoadError}
          fallback={
            <span
              aria-hidden="true"
              className="flex h-full items-center justify-center text-sm font-medium tracking-wider text-muted-foreground"
            >
              NO IMAGE
            </span>
          }
        />
      </div>
      <div className="mt-3 md:mt-4">
        <h2 className="break-words text-base font-black leading-snug md:text-xl">
          {route.title}
        </h2>
        <p className="mt-3 inline-block max-w-full rounded-full bg-muted px-3 py-1 text-sm font-medium text-foreground">
          {route.distanceCategory === null ? (
            <>
              <span className="sr-only">距離区分未設定</span>
              <span aria-hidden="true">—</span>
            </>
          ) : (
            ROUTE_DISTANCE_CATEGORY_LABELS[route.distanceCategory]
          )}
        </p>
      </div>
    </Link>
  );
}
