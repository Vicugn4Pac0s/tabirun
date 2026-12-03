import { cn } from "~/frontend/lib/utils";
import AdvancedMarker from "~/frontend/features/googlemap/components/AdvancedMarker";
import type { RouteMapMarker } from "../types";

type RoutePointMarkerProps = Omit<RouteMapMarker, "id"> & {
  map: google.maps.Map | null;
};

/** 地点マーカーを配置し、選択中は大きさ・枠と読み上げ名で区別する。 */
export function RoutePointMarker({
  map,
  position,
  label,
  title,
  color = "var(--map-marker-via)",
  onClick,
  isSelected = false,
}: RoutePointMarkerProps) {
  return (
    <AdvancedMarker
      map={map}
      onClick={onClick}
      position={position}
      title={isSelected ? `${title}（選択中）` : title}
    >
      <div
        className={cn(
          "relative top-4 flex items-center justify-center rounded-full border-2 border-white text-sm font-bold text-white shadow-sm",
          isSelected
            ? "h-10 w-10 ring-4 ring-primary ring-offset-2 ring-offset-background"
            : "h-8 w-8",
        )}
        style={{ backgroundColor: color }}
      >
        {label}
      </div>
    </AdvancedMarker>
  );
}
export default RoutePointMarker;
