"use client";

import { StreetViewMarker } from "~/frontend/features/googlemap/components/StreetViewMarker";
import {
  useGoogleMap,
  useStreetViewState,
} from "~/frontend/features/googlemap/providers/GoogleMapProvider";

/** 下見状態を購読し、利用可能な位置・向きをルート画面の地図に表示する。GoogleMapProvider内で使う。 */
export function RouteStreetViewMarker() {
  const { map } = useGoogleMap();
  const { position, pov, unavailable } = useStreetViewState();
  return (
    <StreetViewMarker
      map={map}
      position={unavailable ? null : position}
      heading={pov?.heading ?? null}
      color="hsl(var(--primary))"
      title="Street Viewの現在位置"
    />
  );
}
