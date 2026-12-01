import type { ReactNode } from "react";
import type { Session } from "next-auth";
import { SessionProvider } from "next-auth/react";

import { Header } from "~/frontend/components/app-ui/Header";
import { AuthUserMenu } from "~/frontend/features/auth/components/AuthUserMenu";

type DefaultLayoutProps = {
  children: ReactNode;
  session?: Session | null;
};

/**
 * 通常ページに共通のヘッダー・本文領域・背景を表示する。
 * セッション未指定時はクライアントで取得する。
 */
export function DefaultLayout({ children, session }: DefaultLayoutProps) {
  return (
    <SessionProvider session={session}>
      <div className="min-h-screen bg-background text-foreground">
        <Header>
          <AuthUserMenu />
        </Header>
        <main>{children}</main>
      </div>
    </SessionProvider>
  );
}
