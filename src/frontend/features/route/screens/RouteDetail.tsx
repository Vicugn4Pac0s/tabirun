"use client";

import Image from "next/image";
import Link from "next/link";
import { BackLink } from "~/frontend/components/app-ui/BackLink";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "~/frontend/components/ui/button";
import type { RouterOutputs } from "~/trpc/react";
import { RunMetricsPanel } from "~/frontend/features/run-metrics/components/RunMetricsPanel";
import { useRunEstimateInputs } from "~/frontend/features/run-metrics/hooks/useRunEstimateInputs";
import { useRouteDelete } from "../hooks/useRouteDelete";
import { GoogleMapProvider } from "~/frontend/features/googlemap/providers/GoogleMapProvider";
import { GOOGLE_MAP_DEFAULT_CENTER } from "~/frontend/config";
import { WarningBanner } from "~/frontend/components/app-ui/WarningBanner";
import { RouteMapCanvas } from "../components/RouteMapCanvas";
import { getRouteCalculationWarningMessage } from "../lib/getRouteCalculationWarningMessage";
import { getRoutePreviewMarkers } from "../lib/getRoutePreviewMarkers";

type RouteDetailProps = {
  route: Pick<
    RouterOutputs["route"]["getById"],
    "id" | "title" | "direction" | "points" | "directionErrorCode" | "images"
  >;
};

/** 保存済みルートの情報と、下見・編集・削除への操作を表示する。 */
export function RouteDetail({ route }: RouteDetailProps) {
  const { remove, isDeleting } = useRouteDelete(route.id);
  const { pace, setPace, weightKg } = useRunEstimateInputs();
  const { direction, directionErrorCode } = route;
  const warningCode =
    direction?.directionSource === "straight_line"
      ? "TOO_MANY_REQUESTS"
      : directionErrorCode;
  const warningMessage = getRouteCalculationWarningMessage(
    warningCode ? { data: { code: warningCode } } : null,
    "saved",
  );
  return (
    <section className="space-y-8">
      <BackLink href="/">ホームへ戻る</BackLink>
      <header className="min-w-0 space-y-2">
        <p className="text-sm text-muted-foreground">保存済みルート</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="min-w-0 break-words text-2xl font-black leading-snug md:text-[2rem]">
            {route.title}
          </h1>
          <Button asChild variant="ghost" className="shrink-0">
            <Link
              href={`/routes/${route.id}/details`}
              aria-disabled={isDeleting}
              onClick={(event) => {
                if (isDeleting) event.preventDefault();
              }}
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              詳細を編集
            </Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            aria-label={isDeleting ? "削除中..." : "削除する"}
            className="ml-auto shrink-0"
            disabled={isDeleting}
            onClick={() => {
              void remove();
            }}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </header>
      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8">
        <div
          role="region"
          aria-label="ルートの地図"
          className="relative h-72 min-w-0 overflow-hidden rounded-lg sm:h-96 lg:h-[36rem]"
        >
          <GoogleMapProvider>
            <RouteMapCanvas
              initialCenter={route.points[0] ?? GOOGLE_MAP_DEFAULT_CENTER}
              path={
                direction?.directionSource === "routes_api"
                  ? direction.path
                  : null
              }
              markers={getRoutePreviewMarkers(
                route.points[0],
                route.points[route.points.length - 1],
              )}
              fitToRoute
            />
          </GoogleMapProvider>
          <nav
            aria-label="地図の操作"
            className="absolute inset-x-3 top-3 z-10 flex flex-wrap gap-2 sm:inset-x-4 sm:top-4"
          >
            <Button asChild>
              <Link
                href={`/routes/${route.id}/preview`}
                aria-disabled={isDeleting}
                onClick={(event) => {
                  if (isDeleting) event.preventDefault();
                }}
              >
                Street Viewで道を見る
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link
                href={`/routes/${route.id}/edit`}
                aria-disabled={isDeleting}
                onClick={(event) => {
                  if (isDeleting) event.preventDefault();
                }}
              >
                ルートを編集
              </Link>
            </Button>
          </nav>
        </div>
        <div className="min-w-0 space-y-8 lg:py-1">
          {warningMessage && <WarningBanner>{warningMessage}</WarningBanner>}
          <div className="min-w-0">
            <RunMetricsPanel
              distanceMeters={direction?.distanceMeters}
              isLoading={false}
              pace={pace}
              onPaceChange={setPace}
              weightKg={weightKg}
            />
          </div>
        </div>
      </div>
      {route.images.length > 0 && (
        <ul
          aria-label="ルート画像"
          className="grid grid-cols-2 gap-3 sm:grid-cols-3"
        >
          {route.images.map((image, index) => (
            <li
              key={image.id}
              className="relative aspect-square overflow-hidden rounded-md bg-muted"
            >
              {image.url ? (
                <Image
                  src={image.url}
                  alt={`ルート画像 ${index + 1}`}
                  fill
                  unoptimized
                  className="object-contain"
                />
              ) : (
                <span className="flex h-full items-center justify-center p-2 text-center text-sm text-muted-foreground">
                  画像を表示できません
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
