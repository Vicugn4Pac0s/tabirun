"use client";

import Link from "next/link";
import { useSession, signIn } from "next-auth/react";
import { Plus, Route, UserRound } from "lucide-react";
import { AuthUserMenu } from "~/frontend/features/auth/components/AuthUserMenu";
import { Button } from "~/frontend/components/ui/button";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "~/frontend/components/ui/avatar";
import { useCurrentUserQuery } from "~/frontend/features/user/api/useCurrentUserQuery";
import { useRoutesQuery } from "~/frontend/features/route/api/useRoutesQuery";
import { RouteCard } from "~/frontend/features/route/components/RouteCard";

function PersonalDashboard() {
  const { user, isLoading, error } = useCurrentUserQuery();
  const {
    routes,
    isLoading: routesLoading,
    error: routesError,
  } = useRoutesQuery();

  return (
    <>
      <section
        aria-labelledby="profile-title"
        className="rounded-2xl border bg-white p-6 sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16">
              <AvatarImage src={user?.image ?? undefined} alt="" />
              <AvatarFallback>
                <UserRound aria-hidden="true" />
              </AvatarFallback>
            </Avatar>
            <div>
              <h2 id="profile-title" className="text-sm text-gray-500">
                マイプロフィール
              </h2>
              {isLoading ? (
                <p role="status">読み込み中...</p>
              ) : error ? (
                <p role="alert" className="text-destructive">
                  プロフィールを取得できませんでした。
                </p>
              ) : (
                <>
                  <p className="mt-1 text-xl font-bold">
                    {user?.name ?? "ランナー"}
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    設定ペース：{user?.pace ?? "未設定"}
                  </p>
                </>
              )}
            </div>
          </div>
          <Button variant="outline" asChild>
            <Link href="/settings/profile">プロフィールを編集</Link>
          </Button>
        </div>
      </section>
      <section
        aria-labelledby="routes-title"
        className="mt-8 border-t border-border py-8 md:mt-12 md:py-12"
      >
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2
              id="routes-title"
              className="text-2xl font-black leading-snug md:text-[2rem]"
            >
              登録ルート
            </h2>
          </div>
          <Button asChild className="h-12 rounded-lg">
            <Link href="/routes/new">
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
              新しいルートを作る
            </Link>
          </Button>
        </div>
        {routesLoading ? (
          <p role="status" className="py-12 text-center text-muted-foreground">
            ルートを読み込み中...
          </p>
        ) : routesError ? (
          <p
            role="alert"
            className="border-y border-border py-6 text-destructive"
          >
            ルートを取得できませんでした。時間をおいて再度お試しください。
          </p>
        ) : routes.length === 0 ? (
          <div className="border-y border-border px-6 py-12 text-center">
            <Route
              className="mx-auto mb-4 h-8 w-8 text-muted-foreground"
              aria-hidden="true"
            />
            <h3 className="font-bold">最初のルートを作ってみましょう</h3>
            <p className="mb-6 mt-2 text-sm text-muted-foreground">
              地図とStreet Viewで道を確認しながら、自分だけのコースを作れます。
            </p>
            <Button variant="outline" asChild>
              <Link href="/routes/new">ルートを作る</Link>
            </Button>
          </div>
        ) : (
          <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden">
            {routes.map((route) => (
              <li
                key={route.id}
                className="w-[75vw] min-w-0 shrink-0 snap-start md:w-auto"
              >
                <RouteCard route={route} pace={user?.pace} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

/**
 * セッション状態に応じてプロフィール・登録ルート、またはログイン案内を表示する。
 * 認証済みの場合だけ個人データの取得画面をマウントする。
 */
export function Dashboard() {
  const { status } = useSession();
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <span className="text-xl font-bold tracking-wider">TABIRUN</span>
          <AuthUserMenu />
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="mb-8">
          <p className="mb-2 text-sm font-medium text-gray-500">MY HOME</p>
          <h1 className="text-3xl font-bold">次は、どこを走ろう？</h1>
          <p className="mt-3 text-gray-500">
            自分のルートを見つけて、ランニングの準備を始めましょう。
          </p>
        </div>
        {status === "loading" ? (
          <p role="status">読み込み中...</p>
        ) : status === "authenticated" ? (
          <PersonalDashboard />
        ) : (
          <section className="rounded-2xl border bg-white p-8 sm:p-12">
            <h2 className="text-xl font-bold">
              知らない道を、自分のコースに。
            </h2>
            <p className="mb-6 mt-3 text-gray-600">
              地図とStreet
              Viewで下見しながら、ランニングルートを作成・保存できます。
            </p>
            <Button onClick={() => void signIn()}>ログインして始める</Button>
          </section>
        )}
      </div>
    </div>
  );
}
