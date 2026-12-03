import Image from "next/image";
import Link from "next/link";
import type { RouterOutputs } from "~/trpc/react";
import type { Pace } from "~/frontend/types/pace";
import { calcMinutesFromDistanceAndPace } from "~/frontend/lib/running";

type RouteCardProps = {
  route: Pick<
    RouterOutputs["route"]["getByUser"][number],
    "id" | "title" | "distanceMeters"
  >;
  pace?: Pace | null;
};

/** 仮画像・名前・保存済み距離・設定ペースからの目安時間を表示し、詳細へ進む。 */
export function RouteCard({ route, pace }: RouteCardProps) {
  const distanceKm =
    route.distanceMeters != null && route.distanceMeters > 0
      ? route.distanceMeters / 1000
      : null;
  const estimateMinutes = calcMinutesFromDistanceAndPace(distanceKm, pace);

  return (
    <Link
      href={`/routes/${route.id}`}
      className="block h-full min-w-0 rounded-lg text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-muted">
        <Image
          src="/images/route-sample.jpg"
          alt=""
          fill
          sizes="(min-width: 1152px) 347px, (min-width: 768px) 33vw, 75vw"
          className="object-cover"
        />
      </div>
      <div className="mt-3 md:mt-4">
        <h2 className="break-words text-base font-black leading-snug md:text-xl">
          {route.title}
        </h2>
        <div className="mt-3 space-y-2 font-inter tabular-nums md:mt-4 md:flex md:flex-wrap md:items-baseline md:justify-between md:gap-3 md:space-y-0">
          <p>
            <strong className="text-2xl font-black italic leading-none text-primary md:text-[2rem]">
              {distanceKm?.toFixed(1) ?? "—"}
            </strong>
            <span className="ml-2 text-xs text-muted-foreground md:text-sm">
              km
            </span>
          </p>
          <p className="text-xs text-muted-foreground">
            目安 {estimateMinutes ?? "—"}分
          </p>
        </div>
      </div>
    </Link>
  );
}
