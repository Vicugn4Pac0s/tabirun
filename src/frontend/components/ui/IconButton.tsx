import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle, type LucideIcon } from "lucide-react";
import type { ComponentPropsWithRef } from "react";
import { buttonBase } from "~/frontend/components/styles/buttonBaseStyles";
import { cn } from "~/frontend/lib/utils";

const iconButtonVariants = cva([buttonBase, "shrink-0 rounded-full"], {
  variants: {
    variant: {
      destructive:
        "text-muted-foreground hover:bg-destructive/10 hover:text-destructive",
      destructiveOverlay: "bg-black/60 text-white hover:bg-destructive",
    },
    size: {
      default: "size-11",
      sm: "size-8",
    },
  },
  defaultVariants: { variant: "destructive", size: "default" },
});

type IconButtonProps = Omit<
  ComponentPropsWithRef<"button">,
  "aria-busy" | "children" | "dangerouslySetInnerHTML" | "type"
> &
  VariantProps<typeof iconButtonVariants> & {
    icon: LucideIcon;
    "aria-label": string;
    loading?: boolean;
  };

/** 読み上げ用の名前を持つ丸型のアイコン操作。処理中は押下を無効にする。 */
export function IconButton({
  icon: Icon,
  loading = false,
  disabled,
  variant,
  size,
  className,
  ...props
}: IconButtonProps) {
  return (
    <button
      {...props}
      type="button"
      className={cn(iconButtonVariants({ variant, size, className }))}
      disabled={loading || disabled === true}
      aria-busy={loading}
    >
      {loading ? (
        <LoaderCircle
          aria-hidden="true"
          className="animate-spin motion-reduce:animate-none"
        />
      ) : (
        <Icon aria-hidden="true" />
      )}
    </button>
  );
}
