"use client";
import { useEffect } from "react";
import StreetView from "~/frontend/features/googlemap/components/StreetView";
import {
  useGoogleMap,
  useStreetViewState,
} from "~/frontend/features/googlemap/providers/GoogleMapProvider";

type RouteStreetViewProps = {
  initialCenter: google.maps.LatLngLiteral;
  onReady: () => void;
  onPositionChange?: (position: google.maps.LatLngLiteral) => void;
};
/** 下見用パノラマと表示不可の案内を表示する。GoogleMapProvider内で使う。 */
export function RouteStreetView({
  initialCenter,
  onReady,
  onPositionChange,
}: RouteStreetViewProps) {
  const { map, streetViewRef, setStreetViewPosition, setStreetViewPov } =
    useGoogleMap();
  useEffect(
    () => () => {
      // 下見を閉じた後も地図だけを表示する場合に、古い位置マーカーを残さない。
      setStreetViewPosition(null);
      setStreetViewPov(null);
    },
    [setStreetViewPosition, setStreetViewPov],
  );
  return (
    <>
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
      <StreetViewUnavailableMessage />
    </>
  );
}

// 利用可否の購読を案内表示に閉じ、位置・向きの更新でパノラマを再描画しない。
function StreetViewUnavailableMessage() {
  const { unavailable } = useStreetViewState();
  return unavailable ? (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/55 px-6 text-center text-white">
      <div>
        <p className="text-lg font-bold">
          この地点ではStreet Viewを表示できません
        </p>
        <p className="mt-2 text-sm text-white/80">
          道路沿いなど、Street Viewに対応した地点を選んでください。
        </p>
      </div>
    </div>
  ) : null;
}
