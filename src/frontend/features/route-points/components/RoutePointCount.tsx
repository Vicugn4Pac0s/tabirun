import { ROUTE_POINTS_MAX } from "~/shared/schemas";

type RoutePointCountProps = {
  count: number;
};

/** 現在の地点数と上限を表示し、上限到達時は案内を添える。 */
export function RoutePointCount({ count }: RoutePointCountProps) {
  return (
    <div
      role="status"
      aria-label="ルートの地点数"
      className="px-1 text-xs leading-4 text-foreground"
    >
      <p>
        地点{" "}
        <strong className="font-inter font-bold tabular-nums text-primary">
          {count}
        </strong>{" "}
        / {ROUTE_POINTS_MAX}
      </p>
      {count >= ROUTE_POINTS_MAX && (
        <p className="mt-2">1ルート{ROUTE_POINTS_MAX}地点までです</p>
      )}
    </div>
  );
}
