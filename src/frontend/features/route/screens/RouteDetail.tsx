"use client";

import Link from "next/link";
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
    "id" | "title" | "direction" | "points" | "directionErrorCode"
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
      <Link
        href="/"
        className="inline-block text-sm font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        ホームへ戻る
      </Link>
      <header className="min-w-0 space-y-2">
        <p className="text-sm text-muted-foreground">保存済みルート</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="min-w-0 break-words text-2xl font-black leading-snug md:text-[2rem]">
            {route.title}
          </h1>
          <Button
            asChild
            variant="ghost"
            className="h-10 shrink-0 rounded-lg px-3 text-muted-foreground shadow-none hover:text-foreground aria-disabled:cursor-not-allowed aria-disabled:opacity-40"
          >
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
            size="icon"
            aria-label={isDeleting ? "削除中..." : "削除する"}
            className="ml-auto h-10 w-10 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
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
              path={direction?.path ?? null}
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
            <Button
              asChild
              className="h-12 rounded-lg aria-disabled:cursor-not-allowed aria-disabled:opacity-40"
            >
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
            <Button
              asChild
              variant="outline"
              className="h-12 rounded-lg border-0 bg-background shadow-md hover:bg-card aria-disabled:cursor-not-allowed aria-disabled:opacity-40"
            >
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
    </section>
  );
}
