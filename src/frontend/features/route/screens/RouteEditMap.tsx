"use client";

import { STREET_VIEW_UNAVAILABLE_MESSAGE } from "../constants";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useUpdateRoutePoints } from "../api/useUpdateRoutePoints";
import { useRouteDelete } from "../hooks/useRouteDelete";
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
import { useRoutePointEditor } from "../hooks/useRoutePointEditor";
import { useRoutePointChanges } from "../hooks/useRoutePointChanges";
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
  const router = useRouter();
  const { updatePoints, isUpdating } = useUpdateRoutePoints();
  const { remove: removeRoute, isDeleting } = useRouteDelete(route.id);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSaving = isSubmitting || isUpdating;
  const isBusy = isSaving || isDeleting;
  const pointEditor = useRoutePointEditor(route.points);
  const { saveInput, isDirty, confirmNavigation, discardChanges, markSaved } =
    useRoutePointChanges(pointEditor);
  const submitting = useRef(false);
  const {
    points,
    canUndo,
    undo,
    selectedPoint,
    setSelectedPoint,
    isSelectedPointInRoute,
    canTogglePoint,
    toggleSelectedPoint,
  } = pointEditor;
  const { polylinePath, directions, isLoading, warningMessage } =
    useRouteEditDirection(route, points);
  const { pace, setPace, weightKg } = useRunEstimateInputs();
  const [panelOpen, setPanelOpen] = useState(false);
  const { unavailable } = useStreetViewState();
  const moveToPoint = useMoveStreetView();

  const handleSave = async () => {
    if (submitting.current || isBusy || !saveInput) return;
    submitting.current = true;
    setIsSubmitting(true);
    try {
      try {
        await updatePoints({
          id: route.id,
          ...saveInput,
        });
      } catch {
        toast.error(
          "ルートを更新できませんでした。時間をおいて再度お試しください。",
        );
        return;
      }
      toast.success("ルートを更新しました。");
      markSaved(saveInput.points);
      router.push(
        `/routes/${route.id}${route.status === "draft" ? "/details" : ""}`,
      );
      router.refresh();
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  };
  const handleRemove = async () => {
    if (submitting.current || isBusy) return;
    submitting.current = true;
    try {
      await removeRoute();
    } finally {
      submitting.current = false;
    }
  };

  return (
    <NavigationGuardProvider
      confirmNavigation={() => !isBusy && confirmNavigation()}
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
            <DropdownMenuItem
              disabled={!isDirty || isBusy}
              onSelect={discardChanges}
            >
              リセット
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              disabled={isBusy}
              onSelect={() => void handleRemove()}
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
              canTogglePoint={canTogglePoint && !unavailable && !isBusy}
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
                  disabled={!saveInput || isBusy}
                  onClick={() => {
                    void handleSave();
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
