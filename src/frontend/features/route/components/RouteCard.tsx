"use client";

import Link from "next/link";
import type { RouterOutputs } from "~/trpc/react";
import type { Pace } from "~/frontend/types/pace";
import { calcMinutesFromDistanceAndPace } from "~/frontend/lib/running";
import { ImageFrame } from "./ImageFrame";

type RouteCardProps = {
  route: Pick<
    RouterOutputs["route"]["getByUser"][number],
    "id" | "title" | "distanceMeters" | "thumbnailUrl"
  >;
  pace?: Pace | null;
  onThumbnailLoadError?: () => void;
};

/** サムネイル・名前・距離・目安時間を表示し、詳細へ進む。 */
export function RouteCard({
  route,
  pace,
  onThumbnailLoadError,
}: RouteCardProps) {
  const distanceKm =
    route.distanceMeters != null && route.distanceMeters > 0
      ? route.distanceMeters / 1000
      : null;
  const estimateMinutes = calcMinutesFromDistanceAndPace(distanceKm, pace);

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
        <div className="mt-3 space-y-2 font-inter tabular-nums md:mt-4 md:flex md:flex-wrap md:items-baseline md:justify-between md:gap-3 md:space-y-0">
          <p>
            <strong className="text-2xl font-black italic leading-none text-primary md:text-[2rem]">
              {distanceKm?.toFixed(1) ?? "—"}
            </strong>
            <span className="ml-2 text-xs text-muted-foreground md:text-sm">
              km
            </span>
          </p>
          <p className="text-xs text-muted-foreground">
            目安 {estimateMinutes ?? "—"}分
          </p>
        </div>
      </div>
    </Link>
  );
}
