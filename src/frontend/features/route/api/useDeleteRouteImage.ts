import { api } from "~/trpc/react";

/** 添付を削除し、成功時に対象ルートの詳細を再取得する。 */
export function useDeleteRouteImage(routeId: number) {
  const utils = api.useUtils();
  const { mutateAsync } = api.routeImage.delete.useMutation({
    onSuccess: () => utils.route.getById.invalidate({ id: routeId }),
  });
  return { deleteRouteImage: mutateAsync };
}
