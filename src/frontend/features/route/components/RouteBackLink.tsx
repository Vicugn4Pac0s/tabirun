import { ChevronLeft } from "lucide-react";
import { GuardedLink } from "~/frontend/providers/GuardedLink";

type RouteBackLinkProps = {
  href: string;
  label: string;
  disabled?: boolean;
};

export function RouteBackLink({
  href,
  label,
  disabled = false,
}: RouteBackLinkProps) {
  return (
    <GuardedLink
      href={href}
      aria-label={label}
      title={label}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : undefined}
      onClick={(event) => {
        if (disabled) event.preventDefault();
      }}
      className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-background text-primary shadow-md transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 aria-disabled:cursor-not-allowed aria-disabled:opacity-40"
    >
      <ChevronLeft className="h-5 w-5" aria-hidden="true" />
    </GuardedLink>
  );
}
