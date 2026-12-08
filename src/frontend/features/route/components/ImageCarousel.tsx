"use client";

import { Children, type ReactNode } from "react";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "~/frontend/components/ui/carousel";
import { cn } from "~/frontend/lib/utils";

type ImageCarouselProps = {
  children: ReactNode;
  label: string;
};

/** 画像を欄の幅に応じて2〜4枚表示し、続きがあれば次の画像の端を見せる。 */
export function ImageCarousel({ children, label }: ImageCarouselProps) {
  const items = Children.toArray(children);
  if (items.length === 0) return null;

  return (
    <Carousel
      aria-label={label}
      className="[container-type:inline-size]"
      opts={{
        align: "start",
        breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } },
      }}
    >
      <CarouselContent
        role="list"
        aria-label={label}
        className={cn(
          "-ml-3 [--carousel-columns:2] [touch-action:pan-y_pinch-zoom] [@container_(min-width:30rem)]:[--carousel-columns:3] [@container_(min-width:46rem)]:[--carousel-columns:4]",
          // 画像間の pl-3 に相当する余白と、次の画像を見せる 2rem を確保する。
          items.length > 2
            ? "[--carousel-peek:2.75rem]"
            : "[--carousel-peek:0px]",
          items.length === 3 &&
            "[@container_(min-width:30rem)]:[--carousel-peek:0px]",
          items.length === 4 &&
            "[@container_(min-width:46rem)]:[--carousel-peek:0px]",
        )}
      >
        {Children.map(items, (item) => (
          <CarouselItem
            role="listitem"
            aria-roledescription={undefined}
            className="basis-[calc((100%_-_var(--carousel-peek))_/_var(--carousel-columns))] pl-3"
          >
            {item}
          </CarouselItem>
        ))}
      </CarouselContent>
      <div className="hidden justify-end gap-2 pt-2 has-[button:enabled]:flex">
        <CarouselPrevious
          className="static translate-y-0"
          aria-label="前の画像へ"
        />
        <CarouselNext
          className="static translate-y-0"
          aria-label="次の画像へ"
        />
      </div>
    </Carousel>
  );
}
