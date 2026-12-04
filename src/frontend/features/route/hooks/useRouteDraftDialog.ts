import { useState } from "react";
import { useDraftRoutesQuery } from "../api/useDraftRoutesQuery";

/** 初回取得時だけ下書き一覧を自動表示する。編集開始後や手動操作後には自動で開かない。 */
export function useRouteDraftDialog({
  isDirty,
  isSaving,
}: {
  isDirty: boolean;
  isSaving: boolean;
}) {
  const { drafts, isLoading, error } = useDraftRoutesQuery({ enabled: true });
  const [initialOpen, setInitialOpen] = useState<boolean | null>(null);
  const [manualOpen, setManualOpen] = useState<boolean | null>(null);

  if (initialOpen === null && (!isLoading || isDirty || isSaving)) {
    setInitialOpen(
      !isLoading && !error && drafts.length > 0 && !isDirty && !isSaving,
    );
  }

  return {
    draftsOpen: manualOpen ?? initialOpen ?? false,
    setDraftsOpen: setManualOpen,
  };
}
