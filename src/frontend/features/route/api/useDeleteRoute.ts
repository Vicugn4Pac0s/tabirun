import { useState } from "react";
import type { RouteDeleteInput } from "~/shared/schemas";
import { api } from "~/trpc/react";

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
      utils.route.getById.invalidate(input),
    ]);
  };

  const deleteRoute = async (input: RouteDeleteInput) => {
    setIsDeleting(true);
    try {
      await mutation.mutateAsync(input);
      await invalidateRoutes(input);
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
