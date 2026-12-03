import { cva } from "class-variance-authority";

/** 地図上部の操作に共通の見た目と、ボタン・リンク双方の無効状態を定義する。 */
export const mapOverlayButtonVariants = cva(
  "inline-flex h-12 shrink-0 items-center justify-center rounded-lg bg-background text-primary shadow-md transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:opacity-40",
  {
    variants: {
      size: {
        icon: "w-12",
        auto: "gap-3 whitespace-nowrap px-3",
      },
    },
    defaultVariants: { size: "icon" },
  },
);
