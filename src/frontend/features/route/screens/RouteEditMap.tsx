"use client";

import { useState } from "react";
import { ActionsDropdownMenu } from "~/frontend/components/app-ui/ActionsDropdownMenu";
import { GuardedLink } from "~/frontend/providers/GuardedLink";
import { NavigationGuardProvider } from "~/frontend/providers/NavigationGuardProvider";
import { DropdownMenuItem } from "~/frontend/components/ui/dropdown-menu";
import { getRouteMenuLabel } from "../lib/getRouteMenuLabel";
import { RunMetricsPanel } from "~/frontend/features/run-metrics/components/RunMetricsPanel";
import { useRunEstimateInputs } from "~/frontend/features/run-metrics/hooks/useRunEstimateInputs";
import { useRouteDirection } from "../hooks/useRouteDirection";

import {
  GoogleMapProvider,
  useGoogleMap,
} from "~/frontend/features/googlemap/providers/GoogleMapProvider";
import { GOOGLE_MAP_DEFAULT_CENTER } from "~/frontend/config";
import { useRouteEditMapForm } from "../hooks/useRouteEditMapForm";
import type { RouterOutputs } from "~/trpc/react";
import { RouteMapLayout } from "../components/RouteMapLayout";
import { RouteMapCanvas } from "../components/RouteMapCanvas";
import { StreetViewPointMarker } from "~/frontend/features/googlemap/components/StreetViewPointMarker";
import { RouteStreetView } from "../components/RouteStreetView";
import { useMoveStreetView } from "~/frontend/features/googlemap/hooks/useMoveStreetView";
import { WarningBanner } from "~/frontend/components/app-ui/WarningBanner";
import { RouteControls } from "../components/RouteControls";
import SubActionButton from "~/frontend/features/route-points/components/SubActionButton";
import { RoutePointCount } from "~/frontend/features/route-points/components/RoutePointCount";

import { RouteBackLink } from "../components/RouteBackLink";
import RouteMenuButton from "../components/RouteMenuButton";

type RouteEditMapProps = {
  route: Pick<
    RouterOutputs["route"]["getById"],
    "id" | "status" | "points" | "direction" | "directionErrorCode"
  >;
};

function RouteEditMapContent({ route }: RouteEditMapProps) {
  const {
    points,
    isDirty,
    canSave,
    canUndo,
    undo,
    reset,
    confirmDiscard,
    isSaving,
    save,
    setSelectedPoint,
    isSelectedPointRegistered,
    canTogglePoint,
    toggleSelectedPoint,
  } = useRouteEditMapForm(route);
  const { polylinePath, directions, isLoading, warningMessage } =
    useRouteDirection(route, points);
  const { pace, setPace, weightKg } = useRunEstimateInputs();
  const [panelOpen, setPanelOpen] = useState(false);
  const { map, streetViewPosition, streetViewPov, streetViewUnavailable } =
    useGoogleMap();
  const moveToPoint = useMoveStreetView();
  return (
    <NavigationGuardProvider
      confirmNavigation={() => !isSaving && confirmDiscard()}
    >
      <h1 className="sr-only">ルートを編集</h1>
      <RouteMapLayout
        mapContent={
          <RouteMapCanvas
            initialCenter={route.points[0] ?? GOOGLE_MAP_DEFAULT_CENTER}
            path={polylinePath}
            markers={points.map((point, index) => ({
              id: String(index),
              position: point,
              label: String(index + 1),
              title: `地点 ${index + 1}`,
            }))}
            isLoading={isLoading}
            fitToRoute
            onPointClick={(point) => {
              void moveToPoint(point);
            }}
          >
            <StreetViewPointMarker
              map={map}
              latLng={streetViewUnavailable ? null : streetViewPosition}
              pov={streetViewPov}
            />
          </RouteMapCanvas>
        }
        streetViewContent={
          <RouteStreetView
            initialCenter={route.points[0] ?? GOOGLE_MAP_DEFAULT_CENTER}
            onReady={() => {
              void moveToPoint(route.points[0] ?? GOOGLE_MAP_DEFAULT_CENTER);
            }}
            onPositionChange={setSelectedPoint}
          />
        }
        topLeftContent={
          <div className="flex flex-col items-start gap-2">
            <div className="flex items-center gap-2">
              <RouteBackLink
                href={`/routes/${route.id}${route.status === "draft" ? "/details" : ""}`}
                label="ルート詳細に戻る"
                disabled={isSaving}
              />
              <RouteMenuButton
                label={getRouteMenuLabel(directions?.distanceMeters, isLoading)}
                aria-label={`ルート情報を${panelOpen ? "閉じる" : "開く"}`}
                aria-expanded={panelOpen}
                onClick={() => setPanelOpen((value) => !value)}
              />
            </div>
            <RoutePointCount count={points.length} />
          </div>
        }
        topRightContent={
          <ActionsDropdownMenu
            aria-label="ルート操作を開く"
            disabled={isSaving}
          >
            <DropdownMenuItem asChild>
              <GuardedLink
                href={`/routes/${route.id}${route.status === "draft" ? "/details" : ""}`}
              >
                ルート詳細に戻る
              </GuardedLink>
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!isDirty || isSaving} onSelect={reset}>
              リセット
            </DropdownMenuItem>
          </ActionsDropdownMenu>
        }
        warningContent={
          warningMessage && <WarningBanner>{warningMessage}</WarningBanner>
        }
        bottomContent={
          <RouteControls
            pointType={isSelectedPointRegistered ? "delete" : "add"}
            canTogglePoint={canTogglePoint}
            onTogglePoint={toggleSelectedPoint}
            leftButton={
              <SubActionButton
                type="undo"
                label="1つ戻す"
                disabled={!canUndo || isSaving}
                onClick={undo}
              />
            }
            rightButton={
              <SubActionButton
                type="save"
                label={isSaving ? "更新中..." : "更新する"}
                disabled={!canSave || isSaving}
                onClick={() => {
                  void save();
                }}
              />
            }
          />
        }
        panelContent={
          <RunMetricsPanel
            distanceMeters={directions?.distanceMeters}
            isLoading={isLoading}
            pace={pace}
            onPaceChange={setPace}
            weightKg={weightKg}
          />
        }
        panelOpen={panelOpen}
        onPanelOpenChange={setPanelOpen}
      />
    </NavigationGuardProvider>
  );
}

/**
 * 保存済みルートの編集画面を、専用のGoogleMapProviderで包んで表示する。
 * 初期編集値は初回のrouteを使うため、別ルートへ切り替える際は呼出側で再マウントする。
 */
export function RouteEditMap(props: RouteEditMapProps) {
  return (
    <GoogleMapProvider>
      <RouteEditMapContent {...props} />
    </GoogleMapProvider>
  );
}
