"use client";

import { STREET_VIEW_UNAVAILABLE_MESSAGE } from "../constants";
import { useRef, useState } from "react";
import { RouteDraftDialog } from "../components/RouteDraftDialog";
import { ActionsDropdownMenu } from "~/frontend/components/app-ui/ActionsDropdownMenu";
import { GuardedLink } from "~/frontend/providers/GuardedLink";
import { NavigationGuardProvider } from "~/frontend/providers/NavigationGuardProvider";
import { DropdownMenuItem } from "~/frontend/components/ui/dropdown-menu";
import { getRouteMenuLabel } from "../lib/getRouteMenuLabel";
import { RunMetricsPanel } from "~/frontend/features/run-metrics/components/RunMetricsPanel";
import { useRunEstimateInputs } from "~/frontend/features/run-metrics/hooks/useRunEstimateInputs";
import { useRoutePolylinePath } from "~/frontend/features/googlemap/hooks/useRoutePolylinePath";

import {
  GoogleMapProvider,
  useStreetViewState,
} from "~/frontend/features/googlemap/providers/GoogleMapProvider";
import { getRouteCalculationWarningMessage } from "../lib/getRouteCalculationWarningMessage";
import { useRouteDraftDialog } from "../hooks/useRouteDraftDialog";
import { useRouteCreateMap } from "../hooks/useRouteCreateMap";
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

type RouteCreateMapProps = { defaultCenter: google.maps.LatLngLiteral };

function RouteCreateMapContent({ defaultCenter }: RouteCreateMapProps) {
  const { editor, save, isSaving } = useRouteCreateMap();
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
  const { polylinePath, directions, isLoading, error } = useRoutePolylinePath(
    points,
    { canUseDirections: true },
  );
  const warningMessage = getRouteCalculationWarningMessage(error, "editable");
  const { pace, setPace, weightKg } = useRunEstimateInputs();
  const [panelOpen, setPanelOpen] = useState(false);
  const { draftsOpen, setDraftsOpen } = useRouteDraftDialog({
    isDirty,
    isSaving,
  });
  const actionsTriggerRef = useRef<HTMLButtonElement>(null);
  const { unavailable } = useStreetViewState();
  const moveToPoint = useMoveStreetView();
  return (
    <NavigationGuardProvider
      confirmNavigation={() => !isSaving && confirmDiscard()}
    >
      <h1 className="sr-only">ルートを作成</h1>
      <RouteDraftDialog
        open={draftsOpen}
        onOpenChange={setDraftsOpen}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          actionsTriggerRef.current?.focus();
        }}
      />
      <RouteMapLayout
        mapContent={
          <RouteMapCanvas
            initialCenter={defaultCenter}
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
            initialCenter={defaultCenter}
            onReady={() => {
              void moveToPoint(defaultCenter);
            }}
            onPositionChange={setSelectedPoint}
          />
        }
        topLeftContent={
          <div className="flex flex-col items-start gap-2">
            <div className="flex items-center gap-2">
              <RouteBackLink
                href="/"
                label="ホームへ戻る"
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
            modal={false}
            ref={actionsTriggerRef}
            onCloseAutoFocus={(event) => {
              if (draftsOpen) event.preventDefault();
            }}
          >
            <DropdownMenuItem onSelect={() => setDraftsOpen(true)}>
              下書きから再開
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <GuardedLink href={"/"}>ホームへ戻る</GuardedLink>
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
                  disabled={!canUndo || isSaving}
                  onClick={undo}
                />
              }
              rightButton={
                <SubActionButton
                  type="save"
                  label={isSaving ? "保存中..." : "詳細入力へ"}
                  disabled={!canSave || isSaving}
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
 * 地図で地点を選ぶルート作成画面を、専用のGoogleMapProviderで包んで表示する。
 * 未保存の変更がある移動には破棄確認を行い、保存中の移動を抑止する。
 */
export function RouteCreateMap(props: RouteCreateMapProps) {
  return (
    <GoogleMapProvider>
      <RouteCreateMapContent {...props} />
    </GoogleMapProvider>
  );
}
