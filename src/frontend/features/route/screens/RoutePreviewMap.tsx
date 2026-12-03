"use client";

import { STREET_VIEW_UNAVAILABLE_MESSAGE } from "../constants";
import { useState } from "react";
import { getRouteMenuLabel } from "../lib/getRouteMenuLabel";
import type { RouterOutputs } from "~/trpc/react";
import { getRouteCalculationWarningMessage } from "../lib/getRouteCalculationWarningMessage";
import { RouteMapCanvas } from "../components/RouteMapCanvas";
import { RouteStreetViewMarker } from "../components/RouteStreetViewMarker";
import { RouteStreetView } from "../components/RouteStreetView";
import { useMoveStreetView } from "~/frontend/features/googlemap/hooks/useMoveStreetView";
import { toast } from "sonner";
import { WarningBanner } from "~/frontend/components/app-ui/WarningBanner";
import { GoogleMapProvider } from "~/frontend/features/googlemap/providers/GoogleMapProvider";
import { RunMetricsPanel } from "~/frontend/features/run-metrics/components/RunMetricsPanel";
import { useRunEstimateInputs } from "~/frontend/features/run-metrics/hooks/useRunEstimateInputs";
import { getRoutePreviewMarkers } from "../lib/getRoutePreviewMarkers";
import { GOOGLE_MAP_DEFAULT_CENTER } from "~/frontend/config";
import { RouteMapLayout } from "../components/RouteMapLayout";

import { RouteBackLink } from "../components/RouteBackLink";
import RouteMenuButton from "../components/RouteMenuButton";

type RoutePreviewMapProps = {
  route: Pick<
    RouterOutputs["route"]["getById"],
    "id" | "title" | "points" | "direction" | "directionErrorCode"
  >;
};

function RoutePreviewMapContent({ route }: RoutePreviewMapProps) {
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
  const start = route.points[0];
  const goal = route.points[route.points.length - 1];
  const markers = getRoutePreviewMarkers(start, goal);
  const [panelOpen, setPanelOpen] = useState(false);
  const moveToPoint = useMoveStreetView();
  return (
    <>
      <h1 className="sr-only">{route.title}</h1>
      <RouteMapLayout
        mapContent={
          <RouteMapCanvas
            initialCenter={route.points[0] ?? GOOGLE_MAP_DEFAULT_CENTER}
            path={
              direction?.directionSource === "routes_api"
                ? direction.path
                : null
            }
            markers={markers}
            fitToRoute
            onPointClick={async (point) => {
              const result = await moveToPoint(point);
              if (result === "unavailable") {
                toast.error(STREET_VIEW_UNAVAILABLE_MESSAGE);
              }
            }}
          >
            <RouteStreetViewMarker />
          </RouteMapCanvas>
        }
        streetViewContent={
          <RouteStreetView
            initialCenter={route.points[0] ?? GOOGLE_MAP_DEFAULT_CENTER}
            onReady={() => {
              void moveToPoint(route.points[0] ?? GOOGLE_MAP_DEFAULT_CENTER);
            }}
          />
        }
        topLeftContent={
          <div className="flex items-center gap-2">
            <RouteBackLink
              href={`/routes/${route.id}`}
              label="ルート詳細に戻る"
            />
            <RouteMenuButton
              label={getRouteMenuLabel(direction?.distanceMeters, false)}
              aria-label={`ルート情報を${panelOpen ? "閉じる" : "開く"}`}
              aria-expanded={panelOpen}
              onClick={() => setPanelOpen((value) => !value)}
            />
          </div>
        }
        warningContent={
          warningMessage && <WarningBanner>{warningMessage}</WarningBanner>
        }
        panelContent={
          <RunMetricsPanel
            distanceMeters={direction?.distanceMeters}
            isLoading={false}
            pace={pace}
            onPaceChange={setPace}
            weightKg={weightKg}
          />
        }
        panelOpen={panelOpen}
        onPanelOpenChange={setPanelOpen}
      />
    </>
  );
}

/**
 * 保存済み経路の地図とStreet Viewによる下見画面を表示する。
 * 経路取得失敗や上限到達は警告として表示し、登録地点の下見は続けられる。
 */
export function RoutePreviewMap(props: RoutePreviewMapProps) {
  return (
    <GoogleMapProvider>
      <RoutePreviewMapContent {...props} />
    </GoogleMapProvider>
  );
}
