"use client";

import { signIn } from "next-auth/react";
import { AuthUserMenu } from "~/frontend/features/auth/components/AuthUserMenu";
import { Button } from "~/frontend/components/ui/button";
import { PageContainer } from "~/frontend/components/app-ui/PageContainer";

/** ログイン前のトップページとログイン案内を表示する。 */
export function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <span className="text-xl font-bold tracking-wider">TABIRUN</span>
          <AuthUserMenu />
        </div>
      </header>
      <PageContainer className="max-w-6xl py-10 sm:py-14 md:px-8">
        <div className="mb-8">
          <p className="mb-2 text-sm font-medium text-gray-500">MY HOME</p>
          <h1 className="text-3xl font-bold">次は、どこを走ろう？</h1>
          <p className="mt-3 text-gray-500">
            自分のルートを見つけて、ランニングの準備を始めましょう。
          </p>
        </div>
        <section className="rounded-2xl border bg-white p-8 sm:p-12">
          <h2 className="text-xl font-bold">知らない道を、自分のコースに。</h2>
          <p className="mb-6 mt-3 text-gray-600">
            地図とStreet
            Viewで下見しながら、ランニングルートを作成・保存できます。
          </p>
          <Button onClick={() => void signIn()}>ログインして始める</Button>
        </section>
      </PageContainer>
    </div>
  );
}
