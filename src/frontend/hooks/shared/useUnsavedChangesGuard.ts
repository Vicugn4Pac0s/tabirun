import { useEffect } from "react";

/** 未保存の変更がある間、ブラウザーの離脱を警告し、アプリ内の遷移確認を返す。 */
export function useUnsavedChangesGuard(hasUnsavedChanges: boolean) {
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const beforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [hasUnsavedChanges]);

  return () =>
    !hasUnsavedChanges ||
    window.confirm("未保存の変更があります。破棄して移動しますか？");
}
