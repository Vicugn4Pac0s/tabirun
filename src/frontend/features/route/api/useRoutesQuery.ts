import { api } from "~/trpc/react";

/**
 * ルート一覧と取得状態を返し、未取得時は空配列にする。
 * キャッシュは時間経過で古くせず、画像の読み込み失敗時はURLを再取得できる。
 */
export const useRoutesQuery = () => {
  const { data, isLoading, error, refetch } = api.route.getByUser.useQuery(
    undefined,
    {
      staleTime: Infinity,
    },
  );

  return {
    routes: data ?? [],
    isLoading,
    error: data === undefined ? error : null,
    refreshThumbnailUrls: () => void refetch({ cancelRefetch: false }),
  };
};
