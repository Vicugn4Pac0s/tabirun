"use client";

import { STREET_VIEW_UNAVAILABLE_MESSAGE } from "../constants";
import { useState } from "react";
import { ActionsDropdownMenu } from "~/frontend/components/app-ui/ActionsDropdownMenu";
import { GuardedLink } from "~/frontend/providers/GuardedLink";
import { NavigationGuardProvider } from "~/frontend/providers/NavigationGuardProvider";
import { DropdownMenuItem } from "~/frontend/components/ui/dropdown-menu";
import { getRouteMenuLabel } from "../lib/getRouteMenuLabel";
import { RunMetricsPanel } from "~/frontend/features/run-metrics/components/RunMetricsPanel";
import { useRunEstimateInputs } from "~/frontend/features/run-metrics/hooks/useRunEstimateInputs";
import { useRouteEditDirection } from "../hooks/useRouteEditDirection";

import {
  GoogleMapProvider,
  useStreetViewState,
} from "~/frontend/features/googlemap/providers/GoogleMapProvider";
import { GOOGLE_MAP_DEFAULT_CENTER } from "~/frontend/config";
import { useRouteEditMap } from "../hooks/useRouteEditMap";
import type { RouterOutputs } from "~/trpc/react";
import { RouteMapLayout } from "../components/RouteMapLayout";
import { RouteMapCanvas } from "../components/RouteMapCanvas";
import { RouteStreetViewMarker } from "../components/RouteStreetViewMarker";
import { RouteStreetView } from "../components/RouteStreetView";
import { useMoveStreetView } from "~/frontend/features/googlemap/hooks/useMoveStreetView";
import { toast } from "sonner";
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
  const { editor, save, isSaving, remove, isDeleting } = useRouteEditMap(route);
  const isBusy = isSaving || isDeleting;
  const {
    points,
    isDirty,
    canSave,
    canUndo,
    undo,
    reset,
    confirmDiscard,
    selectedPoint,
    setSelectedPoint,
    isSelectedPointInRoute,
    canTogglePoint,
    toggleSelectedPoint,
  } = editor;
  const { polylinePath, directions, isLoading, warningMessage } =
    useRouteEditDirection(route, points);
  const { pace, setPace, weightKg } = useRunEstimateInputs();
  const [panelOpen, setPanelOpen] = useState(false);
  const { unavailable } = useStreetViewState();
  const moveToPoint = useMoveStreetView();
  return (
    <NavigationGuardProvider
      confirmNavigation={() => !isBusy && confirmDiscard()}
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
              isSelected:
                !unavailable &&
                point.lat === selectedPoint?.lat &&
                point.lng === selectedPoint?.lng,
            }))}
            isLoading={isLoading}
            fitToRoute
            onPointClick={async (point) => {
              const result = await moveToPoint(point);
              if (result === "unavailable") {
                toast.error(STREET_VIEW_UNAVAILABLE_MESSAGE);
              }
            }}
          >
            {!isSelectedPointInRoute && <RouteStreetViewMarker />}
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
                disabled={isBusy}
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
          <ActionsDropdownMenu aria-label="ルート操作を開く" disabled={isBusy}>
            <DropdownMenuItem asChild>
              <GuardedLink
                href={`/routes/${route.id}${route.status === "draft" ? "/details" : ""}`}
              >
                ルート詳細に戻る
              </GuardedLink>
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!isDirty || isBusy} onSelect={reset}>
              リセット
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              disabled={isBusy}
              onSelect={() => void remove()}
            >
              このルートを削除
            </DropdownMenuItem>
          </ActionsDropdownMenu>
        }
        warningContent={
          warningMessage && <WarningBanner>{warningMessage}</WarningBanner>
        }
        bottomContent={
          <div className="flex w-full max-w-80 flex-col items-center gap-4">
            {points.length < 2 && (
              <p className="rounded-md bg-background px-3 py-2 text-xs text-foreground shadow-sm">
                保存するには2地点以上を登録してください。
              </p>
            )}
            <RouteControls
              pointType={isSelectedPointInRoute ? "delete" : "add"}
              canTogglePoint={canTogglePoint && !unavailable}
              onTogglePoint={toggleSelectedPoint}
              leftButton={
                <SubActionButton
                  type="undo"
                  label="1つ戻す"
                  disabled={!canUndo || isBusy}
                  onClick={undo}
                />
              }
              rightButton={
                <SubActionButton
                  type="save"
                  label={isSaving ? "更新中..." : "更新する"}
                  disabled={!canSave || isBusy}
                  onClick={() => {
                    void save();
                  }}
                />
              }
            />
          </div>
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
