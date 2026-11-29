"use client";

import Link from "next/link";
import { Plus, Route } from "lucide-react";
import { AuthUserMenu } from "~/frontend/features/auth/components/AuthUserMenu";
import { Button } from "~/frontend/components/ui/button";
import { useCurrentUserQuery } from "~/frontend/features/user/api/useCurrentUserQuery";
import { UserProfileSummary } from "~/frontend/features/user/components/UserProfileSummary";
import { useRoutesQuery } from "~/frontend/features/route/api/useRoutesQuery";
import { RouteList } from "~/frontend/features/route/components/RouteList";
import { InlineError } from "~/frontend/components/app-ui/InlineError";
import { PageContainer } from "~/frontend/components/app-ui/PageContainer";

/** ログイン済みユーザーのプロフィールと登録ルートを表示する。 */
export function Dashboard() {
  const { user, isLoading, error } = useCurrentUserQuery();
  const {
    routes,
    isLoading: routesLoading,
    error: routesError,
  } = useRoutesQuery();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <span className="text-xl font-bold tracking-wider">TABIRUN</span>
          <AuthUserMenu />
        </div>
      </header>
      <PageContainer className="max-w-6xl py-0 md:px-8">
        <UserProfileSummary user={user} isLoading={isLoading} error={error} />
        <section
          aria-labelledby="routes-title"
          className="border-t border-border py-8 md:py-12"
        >
          <div className="mb-6 flex flex-col items-start gap-4 md:mb-8 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-baseline gap-3">
              <h1
                id="routes-title"
                className="text-[2rem] font-black leading-snug"
              >
                登録ルート
              </h1>
              {!routesLoading && !routesError && (
                <p className="text-sm text-muted-foreground">
                  {routes.length}件
                </p>
              )}
            </div>
            <Button asChild className="h-12 rounded-lg">
              <Link href="/routes/new">
                <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                新しいルートを作る
              </Link>
            </Button>
          </div>
          {routesLoading ? (
            <p
              role="status"
              className="py-12 text-center text-muted-foreground"
            >
              ルートを読み込み中...
            </p>
          ) : routesError ? (
            <InlineError>
              ルートを取得できませんでした。時間をおいて再度お試しください。
            </InlineError>
          ) : routes.length === 0 ? (
            <div className="border-y border-border px-6 py-12 text-center">
              <Route
                className="mx-auto mb-4 h-8 w-8 text-muted-foreground"
                aria-hidden="true"
              />
              <h3 className="font-bold">最初のルートを作ってみましょう</h3>
              <p className="mb-6 mt-2 text-sm text-muted-foreground">
                地図とStreet
                Viewで道を確認しながら、自分だけのコースを作れます。
              </p>
              <Button variant="outline" asChild>
                <Link href="/routes/new">ルートを作る</Link>
              </Button>
            </div>
          ) : (
            <RouteList routes={routes} pace={user?.pace} />
          )}
        </section>
      </PageContainer>
    </div>
  );
}
