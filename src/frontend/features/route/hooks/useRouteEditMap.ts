import { useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { RouterOutputs } from "~/trpc/react";
import { useUpdateRoutePoints } from "../api/useUpdateRoutePoints";
import { useRouteDelete } from "./useRouteDelete";
import { useRoutePointEditor } from "./useRoutePointEditor";

/**
 * 既存ルートの編集状態と二重送信を防ぐ保存操作を返す。
 * 更新後は下書きを詳細入力、完了済みを閲覧へ移動する。確認付き削除と保存は同時実行しない。
 */
export function useRouteEditMap(
  route: Pick<RouterOutputs["route"]["getById"], "id" | "points" | "status">,
) {
  const router = useRouter();
  const { updatePoints, isUpdating } = useUpdateRoutePoints();
  const { remove: removeRoute, isDeleting } = useRouteDelete(route.id);
  const editor = useRoutePointEditor(route, {
    disabled: isUpdating || isDeleting,
  });
  const submitting = useRef(false);
  const submit = editor.form.handleSubmit(async (values) => {
    if (!editor.isDirty) return;
    try {
      await updatePoints({
        id: route.id,
        ...values,
      });
    } catch {
      toast.error(
        "ルートを更新できませんでした。時間をおいて再度お試しください。",
      );
      return;
    }
    toast.success("ルートを更新しました。");
    editor.form.reset(values);
    editor.clearUndoHistory();
    router.push(
      `/routes/${route.id}${route.status === "draft" ? "/details" : ""}`,
    );
    router.refresh();
  });
  const save: typeof submit = (event) => {
    if (submitting.current || isUpdating || isDeleting) {
      event?.preventDefault();
      return Promise.resolve();
    }
    submitting.current = true;
    return submit(event).finally(() => {
      submitting.current = false;
    });
  };

  const isSaving = editor.isSubmitting || isUpdating;
  const remove = async () => {
    if (submitting.current || isSaving || isDeleting) return;
    submitting.current = true;
    try {
      await removeRoute();
    } finally {
      submitting.current = false;
    }
  };
  return { editor, save, isSaving, remove, isDeleting };
}
