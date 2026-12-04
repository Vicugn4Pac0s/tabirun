"use client";

import { useRef, type ComponentProps } from "react";
import { LoaderCircle, Trash2 } from "lucide-react";
import { Button } from "~/frontend/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "~/frontend/components/ui/dialog";
import { GuardedLink } from "~/frontend/providers/GuardedLink";
import { useDraftRoutesQuery } from "../api/useDraftRoutesQuery";
import { useRouteDraftDelete } from "../hooks/useRouteDraftDelete";

type RouteDraftDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus?: ComponentProps<typeof DialogContent>["onCloseAutoFocus"];
};

/** 下書き一覧を開いた時に取得し、選んだルートの地図編集へ進むダイアログを表示する。 */
export function RouteDraftDialog({
  open,
  onOpenChange,
  onCloseAutoFocus,
}: RouteDraftDialogProps) {
  const { drafts, isLoading, error } = useDraftRoutesQuery({ enabled: open });
  const { remove, removeAll, deletingId, isDeletingAll } =
    useRouteDraftDelete();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const isBusy = isDeletingAll || deletingId !== null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        className="flex max-h-[80dvh] w-11/12 flex-col gap-5 overflow-hidden rounded-xl bg-card p-5 text-card-foreground sm:rounded-xl sm:p-6"
        onCloseAutoFocus={onCloseAutoFocus}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          titleRef.current?.focus();
        }}
        onKeyDown={(event) => {
          // ダイアログ内のEnter操作を地図の地点操作へ流さない。
          if (event.key === "Enter") event.stopPropagation();
        }}
      >
        <DialogHeader className="pr-8 text-left">
          <DialogTitle ref={titleRef} tabIndex={-1} className="outline-none">
            下書きから再開
          </DialogTitle>
        </DialogHeader>
        {isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">
            下書きを読み込み中...
          </p>
        ) : error ? (
          <p role="alert" className="text-sm text-destructive">
            下書きを取得できませんでした。時間をおいて再度お試しください。
          </p>
        ) : drafts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            作成途中のルートはありません。地図から新しく作成できます。
          </p>
        ) : (
          <>
            <div className="min-h-0 overflow-y-auto">
              <ul className="space-y-1">
                {drafts.map((draft) => {
                  const disabled = isDeletingAll || deletingId === draft.id;
                  return (
                    <li key={draft.id} className="flex items-center gap-2">
                      {disabled ? (
                        <span
                          aria-disabled="true"
                          className="min-w-0 flex-1 break-words px-4 py-2 text-sm opacity-40"
                        >
                          {draft.title}
                        </span>
                      ) : (
                        <Button
                          asChild
                          variant="ghost"
                          className="min-w-0 flex-1"
                        >
                          <GuardedLink
                            href={`/routes/${draft.id}/edit`}
                            title={draft.title}
                          >
                            <span className="line-clamp-2 w-full min-w-0 whitespace-normal break-words text-left">
                              {draft.title}
                            </span>
                          </GuardedLink>
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={isBusy}
                        aria-label={`${draft.title}を削除`}
                        onClick={() => void remove(draft.id)}
                        className="w-12 shrink-0"
                      >
                        {deletingId === draft.id ? (
                          <LoaderCircle
                            aria-hidden="true"
                            className="animate-spin"
                          />
                        ) : (
                          <Trash2 aria-hidden="true" />
                        )}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="flex shrink-0 justify-end">
              <Button
                type="button"
                variant="destructive"
                disabled={isBusy}
                aria-label={
                  isDeletingAll ? "下書きを全て削除中..." : "下書きを全て削除"
                }
                onClick={() => void removeAll(drafts.map((draft) => draft.id))}
              >
                {isDeletingAll ? "削除中..." : "全て削除"}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
