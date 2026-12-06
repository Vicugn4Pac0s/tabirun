import { api, type RouterOutputs } from "~/trpc/react";

const SIGNED_URL_STALE_MS = 55 * 60 * 1000;

type RouteImagesQueryOptions = {
  initialData?: RouterOutputs["route"]["getById"];
};

/** 指定したルートの添付画像と枚数上限を取得する。 */
export function useRouteImagesQuery(
  routeId: number,
  { initialData }: RouteImagesQueryOptions = {},
) {
  return api.route.getById.useQuery(
    { id: routeId },
    {
      initialData,
      staleTime: SIGNED_URL_STALE_MS,
      select: ({ images, maxImagesPerRoute }) => ({
        images,
        maxImagesPerRoute,
      }),
    },
  );
}
