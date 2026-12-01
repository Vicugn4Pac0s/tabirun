"use client";

import type { ReactNode } from "react";
import RouteMapView from "./RouteMapView";
import { WarningBanner } from "~/frontend/components/app-ui/WarningBanner";
import type { RouteMapMarker } from "../types";

type RouteMapProps = {
  initialCenter: google.maps.LatLngLiteral;
  path: google.maps.LatLngLiteral[] | null;
  markers: RouteMapMarker[];
  isLoading?: boolean;
  fitToRoute?: boolean;
  warning?: string | null;
  onSelectedPointChange?: (point: google.maps.LatLngLiteral) => void;
  topLeftContent?: ReactNode;
  topRightContent?: ReactNode;
  bottomContent?: ReactNode;
};

/**
 * 地図とStreet Viewをつなぎ、上部UI・警告・指定された下部UIを配置する。
 * 選択地点を呼出側へ通知する。GoogleMapProvider内で使う。
 */
export function RouteMap({
  initialCenter,
  path,
  markers,
  isLoading = false,
  fitToRoute = false,
  warning,
  onSelectedPointChange,
  topLeftContent,
  topRightContent,
  bottomContent,
}: RouteMapProps) {
  return (
    <RouteMapView
      showStreetView
      initialCenter={initialCenter}
      path={path}
      markers={markers}
      isLoading={isLoading}
      fitToRoute={fitToRoute}
      onSelectedPointChange={onSelectedPointChange}
    >
      <div
        className="pointer-events-none absolute inset-x-3 top-3 z-20 space-y-3 md:inset-x-6 md:top-6"
        onKeyDown={(event) => {
          // 上部UIのEnter操作を地点追加・削除へ流さない。
          if (event.key === "Enter") event.stopPropagation();
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          {topLeftContent && (
            <div className="pointer-events-auto">{topLeftContent}</div>
          )}
          {topRightContent && (
            <div className="pointer-events-auto ml-auto flex flex-wrap justify-end gap-2">
              {topRightContent}
            </div>
          )}
        </div>
        {warning && (
          <div className="pointer-events-auto">
            <WarningBanner>{warning}</WarningBanner>
          </div>
        )}
      </div>
      {bottomContent && (
        <div className="absolute inset-x-3 bottom-4 z-10 flex justify-center md:inset-x-6 md:bottom-6">
          {bottomContent}
        </div>
      )}
    </RouteMapView>
  );
}
