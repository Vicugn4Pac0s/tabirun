import { Children, type ReactNode } from "react";

type RouteCardListProps = {
  children: ReactNode;
};

/** 各カードをリスト項目にし、PCでは3列、モバイルでは横スクロールで並べる。 */
export function RouteCardList({ children }: RouteCardListProps) {
  return (
    <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden">
      {Children.map(children, (card) => (
        <li className="w-[75vw] min-w-0 shrink-0 snap-start md:w-auto">
          {card}
        </li>
      ))}
    </ul>
  );
}
