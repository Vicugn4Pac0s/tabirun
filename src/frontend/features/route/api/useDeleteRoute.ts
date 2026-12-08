import { useState } from "react";
import type { RouteDeleteInput } from "~/shared/schemas";
import { api } from "~/trpc/react";

/** 削除は完了したが、表示用キャッシュの更新に失敗したことを示す。 */
export class RouteDeleteRefreshError extends Error {
  constructor(cause: unknown) {
    super("Route cache refresh failed after deletion", { cause });
    this.name = "RouteDeleteRefreshError";
  }
}

/**
 * ルート削除の操作と状態を返す。個別削除は成功後、一括削除は全件処理後にキャッシュを無効化する。
 */
export const useDeleteRoute = () => {
  const utils = api.useUtils();
  const [isDeleting, setIsDeleting] = useState(false);

  const mutation = api.route.delete.useMutation();

  const invalidateRoutes = async (input?: RouteDeleteInput) => {
    await Promise.all([
      utils.route.getByUser.invalidate(),
      utils.route.getDrafts.invalidate(),
      // 画面を離れる前に削除済みルートを再取得すると NOT_FOUND になる。
      utils.route.getById.invalidate(input, { refetchType: "none" }),
    ]);
  };

  const deleteRoute = async (input: RouteDeleteInput) => {
    setIsDeleting(true);
    try {
      await mutation.mutateAsync(input);
      try {
        await invalidateRoutes(input);
      } catch (error) {
        throw new RouteDeleteRefreshError(error);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const deleteRoutes = async (ids: number[]) => {
    if (ids.length === 0) return { failedCount: 0 };
    setIsDeleting(true);
    try {
      let failedCount = 0;
      for (const id of ids) {
        try {
          await mutation.mutateAsync({ id });
        } catch {
          failedCount += 1;
        }
      }
      // 部分失敗でもサーバーの状態を再取得し、失敗したルートだけを一覧に残す。
      await invalidateRoutes();
      return { failedCount };
    } finally {
      setIsDeleting(false);
    }
  };

  return {
    deleteRoute,
    deleteRoutes,
    isDeleting,
    error: mutation.error,
    reset: mutation.reset,
  };
};
