import Link from "next/link";
import { UserRound } from "lucide-react";
import type { RouterOutputs } from "~/trpc/react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "~/frontend/components/ui/avatar";

type UserProfileSummaryProps = {
  user: Pick<
    NonNullable<RouterOutputs["user"]["getCurrent"]>,
    "name" | "image" | "pace"
  > | null;
  isLoading: boolean;
  error: unknown;
};

/** プロフィールの概要と編集へのリンクを表示する。取得は行わず、読込中・失敗・未設定の表示を切り替える。 */
export function UserProfileSummary({
  user,
  isLoading,
  error,
}: UserProfileSummaryProps) {
  return (
    <section
      aria-label="プロフィール"
      className="flex items-center gap-3 py-6 md:gap-4 md:py-8"
    >
      <Avatar aria-hidden="true" className="h-8 w-8 md:h-10 md:w-10">
        <AvatarImage src={user?.image ?? undefined} alt="" />
        <AvatarFallback className="bg-transparent font-inter text-xl font-bold text-primary">
          {Array.from(user?.name?.trim() ?? "")[0]?.toUpperCase() ?? (
            <UserRound className="h-5 w-5" aria-hidden="true" />
          )}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        {isLoading ? (
          <p role="status" className="text-xs text-muted-foreground">
            読み込み中...
          </p>
        ) : error ? (
          <p role="alert" className="text-xs text-destructive">
            プロフィールを取得できませんでした。
          </p>
        ) : (
          <>
            <h2 className="break-words text-base font-bold leading-snug">
              {user?.name ?? "ランナー"}
            </h2>
            <p className="text-xs text-muted-foreground">
              設定ペース：
              {user?.pace ? `${user.pace.replace(":", "分")}秒 / km` : "未設定"}
            </p>
          </>
        )}
      </div>
      <Link
        href="/settings/profile"
        className="ml-auto inline-flex min-h-10 max-w-[88px] shrink-0 items-center justify-end rounded text-right text-xs font-medium text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring md:max-w-none"
      >
        プロフィールを編集
      </Link>
    </section>
  );
}
