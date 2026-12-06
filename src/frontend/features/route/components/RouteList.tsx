import type { RouterOutputs } from "~/trpc/react";
import type { Pace } from "~/frontend/types/pace";
import { RouteCard } from "./RouteCard";

type RouteListProps = {
  routes: Pick<
    RouterOutputs["route"]["getByUser"][number],
    "id" | "title" | "distanceMeters" | "thumbnailUrl"
  >[];
  pace?: Pace | null;
};

/** PC3列・モバイル横スワイプでルートを並べる。見出しと取得状態の表示は呼出側が担当する。 */
export function RouteList({ routes, pace }: RouteListProps) {
  return (
    <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden">
      {routes.map((route) => (
        <li
          key={route.id}
          className="w-[75vw] min-w-0 shrink-0 snap-start md:w-auto"
        >
          <RouteCard route={route} pace={pace} />
        </li>
      ))}
    </ul>
  );
}
