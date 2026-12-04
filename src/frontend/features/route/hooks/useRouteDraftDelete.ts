import { useRef, useState } from "react";
import { toast } from "sonner";
import { RouteDeleteRefreshError, useDeleteRoute } from "../api/useDeleteRoute";

/** 個別削除は即時、一括削除は確認後に実行し、画面を移動せず結果を通知する。 */
export function useRouteDraftDelete() {
  const { deleteRoute, deleteRoutes } = useDeleteRoute();
  const busy = useRef(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [isDeletingAll, setIsDeletingAll] = useState(false);

  const remove = async (id: number) => {
    if (busy.current) return;
    busy.current = true;
    setDeletingId(id);
    try {
      await deleteRoute({ id });
      toast.success("下書きを削除しました。");
    } catch (error) {
      toast.error(
        error instanceof RouteDeleteRefreshError
          ? "下書き一覧を更新できませんでした。時間をおいて再度お試しください。"
          : "下書きを削除できませんでした。時間をおいて再度お試しください。",
      );
    } finally {
      busy.current = false;
      setDeletingId(null);
    }
  };

  const removeAll = async (ids: number[]) => {
    if (busy.current || ids.length === 0) return;
    if (
      !window.confirm(
        `下書き${ids.length}件を全て削除しますか？この操作は取り消せません。`,
      )
    )
      return;
    busy.current = true;
    setIsDeletingAll(true);
    try {
      const { failedCount } = await deleteRoutes(ids);
      if (failedCount > 0) {
        toast.error(
          `${failedCount}件の下書きを削除できませんでした。時間をおいて再度お試しください。`,
        );
      } else {
        toast.success("下書きを全て削除しました。");
      }
    } catch {
      toast.error(
        "下書き一覧を更新できませんでした。時間をおいて再度お試しください。",
      );
    } finally {
      busy.current = false;
      setIsDeletingAll(false);
    }
  };

  return { remove, removeAll, deletingId, isDeletingAll };
}
