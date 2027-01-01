import { useState } from "react";
import { useDraftRoutesQuery } from "../api/useDraftRoutesQuery";

/**
 * 初回取得時だけ下書き一覧を自動表示する。
 * キャッシュの取り直しが終わるまで判定を待ち、編集開始後や手動操作後には自動で開かない。
 */
export function useRouteDraftDialog({
  isDirty,
  isSaving,
}: {
  isDirty: boolean;
  isSaving: boolean;
}) {
  const { drafts, isLoading, isFetching, error } = useDraftRoutesQuery({
    enabled: true,
  });
  const [initialOpen, setInitialOpen] = useState<boolean | null>(null);
  const [manualOpen, setManualOpen] = useState<boolean | null>(null);
  // キャッシュがあると isLoading は false のままなので、取り直し完了まで待つ。
  const isWaitingForDrafts = isLoading || isFetching;

  if (initialOpen === null && (!isWaitingForDrafts || isDirty || isSaving)) {
    setInitialOpen(
      !isWaitingForDrafts &&
        !error &&
        drafts.length > 0 &&
        !isDirty &&
        !isSaving,
    );
  }

  return {
    draftsOpen: manualOpen ?? initialOpen ?? false,
    setDraftsOpen: setManualOpen,
  };
}
