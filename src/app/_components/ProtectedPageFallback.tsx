import { PageContainer } from "~/frontend/components/app-ui/PageContainer";
import { Login } from "~/frontend/features/auth/screens/Login";
import { UserInitialProfile } from "~/frontend/features/user/screens/UserInitialProfile";
import type { ProtectedPageState } from "~/server/auth/getProtectedPageState";

type ProtectedPageFallbackProps = {
  state: Exclude<ProtectedPageState, { status: "ready" }>;
};

/** ページの認証・初期設定が必要な状態に対応する案内画面を表示する。 */
export function ProtectedPageFallback({ state }: ProtectedPageFallbackProps) {
  if (state.status === "unauthenticated") {
    return (
      <PageContainer size="narrow">
        <div className="py-10">
          <Login />
        </div>
      </PageContainer>
    );
  }
  return (
    <PageContainer size="narrow">
      <div className="flex min-h-[calc(100dvh-4rem)] items-center py-10 md:min-h-[calc(100dvh-5rem)]">
        <UserInitialProfile initialValues={state.initialValues} />
      </div>
    </PageContainer>
  );
}
