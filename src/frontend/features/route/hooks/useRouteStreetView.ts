import { useState } from "react";
import { useGoogleMap } from "~/frontend/features/googlemap/providers/GoogleMapProvider";
import { useMoveStreetView } from "~/frontend/features/googlemap/hooks/useMoveStreetView";

/** 地図からの下見移動とStreet Viewで確定した位置・向きを連動させる。GoogleMapProvider内で使う。 */
export function useRouteStreetView(
  onSelectedPointChange?: (point: google.maps.LatLngLiteral) => void,
) {
  const { streetViewUnavailable, setStreetViewUnavailable } = useGoogleMap();
  const moveStreetView = useMoveStreetView();
  const [position, setPosition] = useState<google.maps.LatLngLiteral | null>(
    null,
  );
  const [pov, setPov] = useState<google.maps.StreetViewPov | null>(null);
  const moveToPoint = async (point: google.maps.LatLngLiteral) => {
    try {
      await moveStreetView(point);
    } catch {
      setStreetViewUnavailable(true);
    }
  };
  const handlePositionChange = (point: google.maps.LatLngLiteral) => {
    setPosition(point);
    onSelectedPointChange?.(point);
  };
  return {
    streetViewMarker: {
      position: streetViewUnavailable ? null : position,
      pov,
    },
    moveToPoint,
    handlePositionChange,
    handlePovChange: setPov,
  };
}
