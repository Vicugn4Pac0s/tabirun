"use client";

import Image from "next/image";
import { signIn } from "next-auth/react";
import { AuthUserMenu } from "~/frontend/features/auth/components/AuthUserMenu";
import { PrimaryButton } from "~/frontend/components/app-ui/PrimaryButton";
import { Header } from "~/frontend/components/app-ui/Header";
import { PageContainer } from "~/frontend/components/app-ui/PageContainer";

/** ログイン前のトップページとログイン案内を表示する。 */
export function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header>
        <AuthUserMenu />
      </Header>
      <section aria-labelledby="hero-title">
        <div className="relative h-[400px] overflow-hidden bg-muted md:h-[512px]">
          <Image
            src="/images/home-hero.jpg"
            alt="川沿いの道を走るランナー"
            fill
            priority
            sizes="100vw"
            className="object-cover object-[61%_center] md:object-[center_57%]"
          />
          <div
            className="absolute inset-0 bg-foreground/15"
            aria-hidden="true"
          />
          <div className="relative flex h-full items-end pb-12 text-white md:items-center md:pb-0">
            <PageContainer>
              <p className="mb-4 text-xs font-bold md:mb-6 md:text-sm">
                走る前に、道を見て決める
              </p>
              <h1
                id="hero-title"
                className="text-[2rem] font-black leading-[1.1] md:text-[4rem]"
              >
                次は、どこを
                <br />
                走ろう？
              </h1>
            </PageContainer>
          </div>
        </div>
        <PageContainer>
          <div className="py-8 md:flex md:items-center md:justify-between md:gap-8 md:py-10">
            <div>
              <h2 className="text-2xl font-bold">
                知らない道を、自分のコースに。
              </h2>
              <p className="mt-3 text-sm text-muted-foreground">
                地図とStreet
                Viewで道を確認しながら、ランニングルートを作成・保存できます。
              </p>
            </div>
            <PrimaryButton
              className="mt-6 shrink-0 md:mt-0"
              onClick={() => void signIn()}
            >
              ログインして始める
            </PrimaryButton>
          </div>
        </PageContainer>
      </section>
    </div>
  );
}
