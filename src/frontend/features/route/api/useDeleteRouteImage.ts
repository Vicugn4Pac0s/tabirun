import { api } from "~/trpc/react";

/** 添付を削除し、成功時にルート詳細と一覧を再取得する。 */
export function useDeleteRouteImage(routeId: number) {
  const utils = api.useUtils();
  const { mutateAsync } = api.routeImage.delete.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.route.getById.invalidate({ id: routeId }),
        utils.route.getByUser.invalidate(),
      ]);
    },
  });
  return { deleteRouteImage: mutateAsync };
}
