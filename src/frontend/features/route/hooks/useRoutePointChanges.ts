import { useEffect, useState } from "react";
import {
  routeCreateDraftSchema,
  type RouteCreateDraftInput,
} from "~/shared/schemas";
import type { useRoutePointEditor } from "./useRoutePointEditor";

type RoutePointDraft = Pick<
  ReturnType<typeof useRoutePointEditor>,
  "points" | "reset"
>;

/** 地点の差分を検証し、最後に保存した地点への破棄操作を返す。 */
export function useRoutePointChanges({ points, reset }: RoutePointDraft) {
  const [savedPoints, setSavedPoints] = useState(points);
  const isDirty =
    points.length !== savedPoints.length ||
    points.some(
      (point, index) =>
        point.lat !== savedPoints[index]?.lat ||
        point.lng !== savedPoints[index]?.lng,
    );
  const parsed = routeCreateDraftSchema.safeParse({ points });
  const saveInput = isDirty && parsed.success ? parsed.data : undefined;

  const confirmNavigation = () =>
    !isDirty ||
    window.confirm("未保存の変更があります。破棄して移動しますか？");

  useEffect(() => {
    if (!isDirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [isDirty]);

  const markSaved = (nextPoints: RouteCreateDraftInput["points"]) => {
    setSavedPoints(nextPoints);
    reset(nextPoints);
  };

  const discardChanges = () => {
    if (isDirty && window.confirm("編集中の変更を破棄してリセットしますか？")) {
      reset(savedPoints);
    }
  };

  return {
    saveInput,
    isDirty,
    confirmNavigation,
    discardChanges,
    markSaved,
  };
}
