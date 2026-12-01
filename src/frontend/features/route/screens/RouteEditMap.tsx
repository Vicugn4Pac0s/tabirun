"use client";

import { useState } from "react";
import { ActionsDropdownMenu } from "~/frontend/components/app-ui/ActionsDropdownMenu";
import { GuardedLink } from "~/frontend/providers/GuardedLink";
import { DropdownMenuItem } from "~/frontend/components/ui/dropdown-menu";
import { getRouteMenuLabel } from "../lib/getRouteMenuLabel";
import { RunMetricsPanel } from "~/frontend/features/run-metrics/components/RunMetricsPanel";
import { useRunEstimateInputs } from "~/frontend/features/run-metrics/hooks/useRunEstimateInputs";
import { useRouteDirection } from "../hooks/useRouteDirection";

import { GoogleMapProvider } from "~/frontend/features/googlemap/providers/GoogleMapProvider";
import { GOOGLE_MAP_DEFAULT_CENTER } from "~/frontend/config";
import { useRouteEditMapForm } from "../hooks/useRouteEditMapForm";
import type { RouterOutputs } from "~/trpc/react";
import { RouteMapLayout } from "../components/RouteMapLayout";
import { RouteMap } from "../components/RouteMap";
import { RouteControls } from "../components/RouteControls";
import { ROUTE_POINTS_MAX } from "~/shared/schemas";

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
    pointsForm,
    isSaving,
    setSelectedPoint,
    pointAction,
    undoAction,
    saveAction,
  } = useRouteEditMapForm(route);
  const { points, confirmDiscard } = pointsForm;
  const { polylinePath, directions, isLoading, warningMessage } =
    useRouteDirection(route, points);
  const { pace, setPace, weightKg } = useRunEstimateInputs();
  const [panelOpen, setPanelOpen] = useState(false);
  return (
    <RouteMapLayout
      panelOpen={panelOpen}
      onPanelOpenChange={setPanelOpen}
      confirmNavigation={() => !isSaving && confirmDiscard()}
      panelContent={
        <RunMetricsPanel
          distanceMeters={directions?.distanceMeters}
          isLoading={isLoading}
          pace={pace}
          onPaceChange={setPace}
          weightKg={weightKg}
        />
      }
    >
      <h1 className="sr-only">ルートを編集</h1>
      <RouteMap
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
        topLeft={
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
            <div
              role="status"
              aria-label="ルートの地点数"
              className="px-1 text-xs leading-4 text-foreground"
            >
              <p>
                地点{" "}
                <strong className="font-inter font-bold tabular-nums text-primary">
                  {points.length}
                </strong>{" "}
                / {ROUTE_POINTS_MAX}
              </p>
              {points.length >= ROUTE_POINTS_MAX && (
                <p className="mt-2">1ルート{ROUTE_POINTS_MAX}地点までです</p>
              )}
            </div>
          </div>
        }
        topRight={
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
            <DropdownMenuItem
              disabled={!pointsForm.isDirty || isSaving}
              onSelect={pointsForm.reset}
            >
              リセット
            </DropdownMenuItem>
          </ActionsDropdownMenu>
        }
        warning={warningMessage}
        onSelectedPointChange={setSelectedPoint}
        bottomControls={
          <RouteControls
            pointAction={pointAction}
            undoAction={undoAction}
            saveAction={saveAction}
          />
        }
      />
    </RouteMapLayout>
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
