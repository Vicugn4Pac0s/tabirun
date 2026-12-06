import { api } from "~/trpc/react";

const SIGNED_URL_REFRESH_MS = 55 * 60 * 1000;

/** 編集中の画像一覧とサーバーの枚数上限を取得し、署名URLを期限前に更新する。 */
export function useRouteImagesQuery(routeId: number) {
  const { data, error, refetch } = api.route.getById.useQuery(
    { id: routeId },
    {
      staleTime: SIGNED_URL_REFRESH_MS,
      refetchInterval: SIGNED_URL_REFRESH_MS,
      select: ({ images, maxImagesPerRoute }) => ({
        images,
        maxImagesPerRoute,
      }),
    },
  );
  return { data, error, refetch };
}
