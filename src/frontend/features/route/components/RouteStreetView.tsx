"use client";
import { useEffect } from "react";
import StreetView from "~/frontend/features/googlemap/components/StreetView";
import { useGoogleMap } from "~/frontend/features/googlemap/providers/GoogleMapProvider";

type RouteStreetViewProps = {
  initialCenter: google.maps.LatLngLiteral;
  onReady: () => void;
  onPositionChange?: (position: google.maps.LatLngLiteral) => void;
};
/** 下見用パノラマを表示し、確定した位置を通知する。GoogleMapProvider内で使う。 */
export function RouteStreetView({
  initialCenter,
  onReady,
  onPositionChange,
}: RouteStreetViewProps) {
  const { map, streetViewRef, setStreetViewPosition, setStreetViewPov } =
    useGoogleMap();
  useEffect(() => {
    return () => {
      // 下見を閉じた後も地図だけを表示する場合に、古い位置マーカーを残さない。
      setStreetViewPosition(null);
      setStreetViewPov(null);
    };
  }, [setStreetViewPosition, setStreetViewPov]);
  return (
    <StreetView
      map={map}
      streetViewRef={streetViewRef}
      options={{
        position: initialCenter,
        pov: { heading: 165, pitch: 0 },
        zoomControl: false,
        addressControl: false,
        motionTrackingControl: false,
        fullscreenControl: false,
      }}
      onInit={onReady}
      onPositionChanged={(position) => {
        const point = position.toJSON();
        setStreetViewPosition(point);
        onPositionChange?.(point);
      }}
      onPovChanged={setStreetViewPov}
    />
  );
}
