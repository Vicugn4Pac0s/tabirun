import type { ReactNode } from "react";
import { cn } from "~/frontend/lib/utils";

type PageContainerProps = {
  children: ReactNode;
  size?: "normal" | "narrow";
};

/** ページ内容を中央に配置し、通常・フォーム向けの最大幅と左右余白を揃える。 */
export function PageContainer({
  children,
  size = "normal",
}: PageContainerProps) {
  return (
    <div
      className={cn(
        "mx-auto w-full px-4 md:px-8",
        size === "narrow" ? "max-w-[44rem]" : "max-w-6xl",
      )}
    >
      {children}
    </div>
  );
}
