import { useEffect, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useFormState, useWatch } from "react-hook-form";
import {
  ROUTE_POINTS_MAX,
  routeCreateDraftSchema,
  type RouteCreateDraftInput,
} from "~/shared/schemas";

type RoutePointEditorOptions = {
  disabled?: boolean;
};

/**
 * 初回のルートを基準に地点編集・選択状態・破棄確認を返す。入力の変更後も基準は更新しない。
 * disabled・送信中は編集操作を止める。追加・削除はUndoでき、リセットは確認後に初回値へ戻す。
 * 変更中はブラウザ離脱を警告する。
 */
export function useRoutePointEditor(
  route: RouteCreateDraftInput,
  { disabled = false }: RoutePointEditorOptions = {},
) {
  const [selectedPoint, setSelectedPoint] =
    useState<google.maps.LatLngLiteral | null>(null);
  const [initial] = useState(() => ({
    points: route.points.map((point) => ({ ...point })),
  }));
  const form = useForm<RouteCreateDraftInput>({
    resolver: zodResolver(routeCreateDraftSchema),
    defaultValues: initial,
    mode: "onChange",
  });
  const points = useWatch({ control: form.control, name: "points" });
  const { isDirty, isValid, isSubmitting } = useFormState({
    control: form.control,
  });
  const canSave = isDirty && isValid;
  const isEditingDisabled = disabled || isSubmitting;
  const history = useRef<RouteCreateDraftInput["points"][]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const clearUndoHistory = () => {
    history.current = [];
    setCanUndo(false);
  };
  const undo = () => {
    if (isEditingDisabled) return;
    const previous = history.current.pop();
    if (!previous) return;
    form.setValue("points", previous, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setCanUndo(history.current.length > 0);
  };

  const togglePoint = (point: google.maps.LatLngLiteral) => {
    if (isEditingDisabled) return;
    const current = form.getValues("points");
    const exists = current.some(
      (item) => item.lat === point.lat && item.lng === point.lng,
    );
    if (!exists && current.length >= ROUTE_POINTS_MAX) return;
    history.current.push(current.map((item) => ({ ...item })));
    setCanUndo(true);
    const next = exists
      ? current.filter(
          (item) => item.lat !== point.lat || item.lng !== point.lng,
        )
      : [...current, { ...point }];
    form.setValue("points", next, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const isSelectedPointRegistered = points.some(
    (point) =>
      point.lat === selectedPoint?.lat && point.lng === selectedPoint?.lng,
  );
  const canTogglePoint =
    !isEditingDisabled &&
    selectedPoint !== null &&
    (isSelectedPointRegistered || points.length < ROUTE_POINTS_MAX);
  const toggleSelectedPoint = () => {
    if (canTogglePoint && selectedPoint) togglePoint(selectedPoint);
  };

  const reset = () => {
    if (isEditingDisabled || !isDirty) return;
    if (window.confirm("編集中の変更を破棄してリセットしますか？")) {
      form.reset(initial);
      clearUndoHistory();
    }
  };
  const confirmDiscard = () =>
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

  return {
    form,
    points,
    isDirty,
    canSave,
    canUndo,
    undo,
    clearUndoHistory,
    isSubmitting,
    togglePoint,
    selectedPoint,
    setSelectedPoint,
    isSelectedPointRegistered,
    canTogglePoint,
    toggleSelectedPoint,
    reset,
    confirmDiscard,
  };
}
