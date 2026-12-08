import { api } from "~/trpc/react";

/** 保存順を更新し、詳細の画像とルート一覧のサムネイルを再取得する。 */
export function useReorderRouteImages() {
  const utils = api.useUtils();
  const { mutateAsync } = api.routeImage.reorder.useMutation({
    onSuccess: async (_data, { routeId }) => {
      await Promise.all([
        utils.route.getById.invalidate({ id: routeId }),
        utils.route.getByUser.invalidate(),
      ]);
    },
    onError: async (error, { routeId }) => {
      if (error.data?.code === "CONFLICT") {
        await utils.route.getById.invalidate({ id: routeId });
      }
    },
  });
  return { reorderRouteImages: mutateAsync };
}
