import { mapOverlayButtonVariants } from "~/frontend/components/styles/mapOverlayButtonVariants";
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
      className={mapOverlayButtonVariants()}
    >
      <ChevronLeft className="h-5 w-5" aria-hidden="true" />
    </GuardedLink>
  );
}
