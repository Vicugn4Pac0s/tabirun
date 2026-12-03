"use client";

import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { Button } from "~/frontend/components/ui/button";
import { GuardedLink } from "~/frontend/providers/GuardedLink";

type BackLinkProps = {
  href: string;
  children: ReactNode;
  disabled?: boolean;
  className?: string;
};

/** 戻るリンクを表示し、離脱確認と無効時の遷移抑止を行う。 */
export function BackLink({
  href,
  children,
  disabled = false,
  className,
}: BackLinkProps) {
  return (
    <Button asChild variant="ghost" className={className}>
      <GuardedLink
        href={href}
        aria-disabled={disabled || undefined}
        tabIndex={disabled ? -1 : undefined}
        onClick={(event) => {
          if (disabled) event.preventDefault();
        }}
      >
        <ChevronLeft aria-hidden="true" />
        {children}
      </GuardedLink>
    </Button>
  );
}
