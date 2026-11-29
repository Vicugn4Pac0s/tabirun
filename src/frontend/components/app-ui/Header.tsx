import type { ReactNode } from "react";
import Link from "next/link";

type HeaderProps = {
  children: ReactNode;
};

/** トップへのロゴリンクと、右側に渡された操作を表示する。 */
export function Header({ children }: HeaderProps) {
  return (
    <header className="bg-white">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-4 px-4 md:min-h-20 md:gap-6 md:px-8">
        <Link
          href="/"
          aria-label="TABIRUN トップ"
          className="font-inter text-2xl font-black italic tracking-[-0.06em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 md:text-[2rem]"
        >
          TABIRUN
        </Link>
        {children}
      </div>
    </header>
  );
}
