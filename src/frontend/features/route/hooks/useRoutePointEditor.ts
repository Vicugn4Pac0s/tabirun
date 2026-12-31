import { useState } from "react";
import { ROUTE_POINTS_MAX, type RouteCreateDraftInput } from "~/shared/schemas";

type RoutePoint = RouteCreateDraftInput["points"][number];

type PointEdits = {
  points: RoutePoint[];
  history: RoutePoint[][];
};

function isSamePoint(point: RoutePoint, other: RoutePoint) {
  return point.lat === other.lat && point.lng === other.lng;
}

/**
 * 地点の選択、追加・削除、Undoを管理する。
 * 初回描画後に基準の地点を入れ替えるときは reset を呼ぶ。
 */
export function useRoutePointEditor(initialPoints: readonly RoutePoint[]) {
  const [selectedPoint, setSelectedPoint] = useState<RoutePoint | null>(null);
  const [{ points, history }, setEdits] = useState<PointEdits>(() => ({
    points: initialPoints.map((point) => ({ ...point })),
    history: [],
  }));

  const isSelectedPointInRoute =
    selectedPoint !== null &&
    points.some((point) => isSamePoint(point, selectedPoint));
  const canTogglePoint =
    selectedPoint !== null &&
    (isSelectedPointInRoute || points.length < ROUTE_POINTS_MAX);

  const togglePoint = (selected: RoutePoint) => {
    const point = { ...selected };
    setEdits((current) => {
      const exists = current.points.some((item) => isSamePoint(item, point));
      if (!exists && current.points.length >= ROUTE_POINTS_MAX) return current;

      const next = exists
        ? current.points.filter((item) => !isSamePoint(item, point))
        : [...current.points, point];
      return { points: next, history: [...current.history, current.points] };
    });
  };

  const undo = () => {
    setEdits((current) => {
      const previous = current.history.at(-1);
      if (!previous) return current;

      return { points: previous, history: current.history.slice(0, -1) };
    });
  };

  const reset = (nextPoints: readonly RoutePoint[]) => {
    setEdits({
      points: nextPoints.map((point) => ({ ...point })),
      history: [],
    });
  };

  return {
    points,
    selectedPoint,
    setSelectedPoint,
    isSelectedPointInRoute,
    canTogglePoint,
    togglePoint,
    toggleSelectedPoint: () => {
      if (selectedPoint !== null) togglePoint(selectedPoint);
    },
    canUndo: history.length > 0,
    undo,
    reset,
  };
}
