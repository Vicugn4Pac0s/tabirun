import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ROUTE_POINTS_MAX } from "~/shared/schemas";
import { useCreateRouteDraft } from "../api/useCreateRouteDraft";
import { useRoutePointsForm } from "./useRoutePointsForm";

/**
 * 新規ルートの編集状態と二重送信を防ぐ保存操作を返す。
 * 保存結果をtoastで通知し、成功時は詳細入力へ履歴を置き換えて移動し、サーバー表示を更新する。
 * 作成ページは履歴に残さない。
 */
export function useRouteCreateMapForm() {
  const router = useRouter();
  const [selectedPoint, setSelectedPoint] =
    useState<google.maps.LatLngLiteral | null>(null);
  const { createDraft, isCreating } = useCreateRouteDraft();
  const pointsForm = useRoutePointsForm({ points: [] });
  const submitting = useRef(false);
  const submit = pointsForm.form.handleSubmit(async (values) => {
    if (!pointsForm.isDirty) return;
    let id: number;
    try {
      const created = await createDraft(values);
      id = created.id;
    } catch {
      toast.error(
        "ルートを保存できませんでした。時間をおいて再度お試しください。",
      );
      return;
    }
    pointsForm.form.reset(values);
    pointsForm.clearUndoHistory();
    toast.success("ルートを保存しました。");
    router.replace(`/routes/${id}/details`);
    router.refresh();
  });
  const save: typeof submit = (event) => {
    if (submitting.current || isCreating) {
      event?.preventDefault();
      return Promise.resolve();
    }
    submitting.current = true;
    return submit(event).finally(() => {
      submitting.current = false;
    });
  };
  const isSaving = pointsForm.isSubmitting || isCreating;
  const isRegisteredPoint = pointsForm.points.some(
    (point) =>
      point.lat === selectedPoint?.lat && point.lng === selectedPoint?.lng,
  );
  const pointType: "add" | "delete" = isRegisteredPoint ? "delete" : "add";
  return {
    pointsForm,
    isSaving,
    save,
    setSelectedPoint,
    pointAction: {
      type: pointType,
      disabled:
        isSaving ||
        !selectedPoint ||
        (!isRegisteredPoint && pointsForm.points.length >= ROUTE_POINTS_MAX),
      onClick: () => {
        if (selectedPoint && !isSaving) pointsForm.togglePoint(selectedPoint);
      },
    },
    undoAction: {
      disabled: !pointsForm.canUndo || isSaving,
      onClick: pointsForm.undo,
    },
    saveAction: {
      label: isSaving ? "保存中..." : "詳細入力へ",
      disabled: !pointsForm.canSave || isSaving,
      onClick: () => {
        void save();
      },
    },
  };
}
