import type { ReactNode } from "react";

type InlineErrorProps = {
  children: ReactNode;
};

/** 画面内の取得エラーを通知する。文言と操作は呼出側から渡す。 */
export function InlineError({ children }: InlineErrorProps) {
  return (
    <div role="alert" className="border-y border-border py-6 text-destructive">
      {children}
    </div>
  );
}
