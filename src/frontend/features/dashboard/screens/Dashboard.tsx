"use client";

import Link from "next/link";
import { Plus, Route } from "lucide-react";
import { useState } from "react";
import { Button } from "~/frontend/components/ui/button";
import { useCurrentUserQuery } from "~/frontend/features/user/api/useCurrentUserQuery";
import { UserProfileSummary } from "~/frontend/features/user/components/UserProfileSummary";
import { useRoutesQuery } from "~/frontend/features/route/api/useRoutesQuery";
import { RouteCard } from "~/frontend/features/route/components/RouteCard";
import { RouteCardList } from "~/frontend/features/route/components/RouteCardList";
import { ROUTE_DISTANCE_CATEGORY_LABELS } from "~/frontend/features/route/constants";
import { InlineError } from "~/frontend/components/app-ui/InlineError";
import { PageContainer } from "~/frontend/components/app-ui/PageContainer";

/** ログイン済みユーザーのプロフィールと登録ルートを表示する。 */
export function Dashboard() {
  const { user, isLoading, error } = useCurrentUserQuery();
  const {
    routes,
    isLoading: routesLoading,
    error: routesError,
    refreshThumbnailUrls,
  } = useRoutesQuery();
  const [categoryFilter, setCategoryFilter] = useState("all");
  const visibleRoutes =
    categoryFilter === "all"
      ? routes
      : routes.filter(
          ({ distanceCategory }) => distanceCategory === categoryFilter,
        );

  return (
    <div>
      <PageContainer>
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
                <p aria-live="polite" className="text-sm text-muted-foreground">
                  {visibleRoutes.length}件
                </p>
              )}
            </div>
            <Button asChild size="lg">
              <Link href="/routes/new">
                <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                新しいルートを作る
              </Link>
            </Button>
          </div>
          {!routesLoading && !routesError && routes.length > 0 && (
            <div className="mb-6 grid gap-3 sm:flex sm:flex-wrap sm:gap-4">
              <label className="grid gap-1.5 text-sm font-medium">
                距離区分（目安）
                <select
                  className="min-h-10 rounded-md border border-input bg-background px-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                  value={categoryFilter}
                  onChange={(event) => setCategoryFilter(event.target.value)}
                >
                  <option value="all">すべて</option>
                  {Object.entries(ROUTE_DISTANCE_CATEGORY_LABELS).map(
                    ([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ),
                  )}
                </select>
              </label>
            </div>
          )}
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
              <h2 className="font-bold">最初のルートを作ってみましょう</h2>
              <p className="mb-6 mt-2 text-sm text-muted-foreground">
                地図とStreet
                Viewで道を確認しながら、自分だけのコースを作れます。
              </p>
              <Button variant="outline" size="lg" asChild>
                <Link href="/routes/new">ルートを作る</Link>
              </Button>
            </div>
          ) : visibleRoutes.length === 0 ? (
            <p className="py-12 text-center text-muted-foreground">
              この距離区分のルートはありません。
            </p>
          ) : (
            <RouteCardList>
              {visibleRoutes.map((route) => (
                <RouteCard
                  key={route.id}
                  route={route}
                  onThumbnailLoadError={refreshThumbnailUrls}
                />
              ))}
            </RouteCardList>
          )}
        </section>
      </PageContainer>
    </div>
  );
}
