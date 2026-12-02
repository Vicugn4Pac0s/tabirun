"use client";
import { useEffect, useRef } from "react";
import { useGoogleMap } from "~/frontend/features/googlemap/providers/GoogleMapProvider";
import { useFocusMapOnRoute } from "~/frontend/features/googlemap/hooks/useFocusMapOnRoute";
import {
  GOOGLE_MAP_DEFAULT_ZOOM,
  GOOGLE_MAP_MAX_ZOOM,
  GOOGLE_MAP_MIN_ZOOM,
} from "~/frontend/config";
import GoogleMapView from "~/frontend/features/googlemap/components/GoogleMapView";
import RoutePointMarker from "./RoutePointMarker";
import type { RouteMapMarker } from "../types";
import StreetViewPointMarker from "~/frontend/features/googlemap/components/StreetViewPointMarker";
import Polyline from "~/frontend/features/googlemap/components/Polyline";

type RouteMapCanvasProps = {
  initialCenter: google.maps.LatLngLiteral;
  path: google.maps.LatLngLiteral[] | null;
  markers: RouteMapMarker[];
  isLoading?: boolean;
  fitToRoute?: boolean;
  streetViewMarker?: {
    position: google.maps.LatLngLiteral | null;
    pov: google.maps.StreetViewPov | null;
  };
  onPointClick?: (point: google.maps.LatLngLiteral) => void;
};
/** 経路と地点を描画する。GoogleMapProvider内で使い、全体表示は読み込み後の初回だけ行う。 */
export function RouteMapCanvas({
  initialCenter,
  path,
  markers,
  isLoading = false,
  fitToRoute = false,
  streetViewMarker,
  onPointClick,
}: RouteMapCanvasProps) {
  const { map, setMap } = useGoogleMap();
  const hasFittedRoute = useRef(false);
  const { focusMapOnRoute } = useFocusMapOnRoute();
  useEffect(() => {
    if (fitToRoute && !isLoading && !hasFittedRoute.current) {
      const positions = path?.length
        ? path
        : markers.map((marker) => marker.position);
      hasFittedRoute.current = focusMapOnRoute(positions);
    }
  }, [fitToRoute, isLoading, path, markers, focusMapOnRoute]);

  return (
    <div className="relative h-full min-h-0 min-w-0">
      <GoogleMapView
        className="h-full"
        map={map}
        setMap={setMap}
        isLoading={isLoading}
        options={{
          center: initialCenter,
          zoom: GOOGLE_MAP_DEFAULT_ZOOM,
          maxZoom: GOOGLE_MAP_MAX_ZOOM,
          minZoom: GOOGLE_MAP_MIN_ZOOM,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: false,
        }}
        onClick={
          onPointClick
            ? (e) => {
                const latLng = e.latLng;
                if (latLng) onPointClick(latLng.toJSON());
              }
            : undefined
        }
      >
        {streetViewMarker && (
          <StreetViewPointMarker
            map={map}
            latLng={streetViewMarker.position}
            pov={streetViewMarker.pov}
          />
        )}
        {path && (
          <Polyline
            map={map}
            path={path}
            options={{ strokeColor: "#F97360", strokeWeight: 4 }}
          />
        )}
        {!isLoading &&
          markers.map((marker) => (
            <RoutePointMarker
              key={marker.id}
              map={map}
              position={marker.position}
              label={marker.label}
              title={marker.title}
              color={marker.color}
              onClick={
                marker.onClick ??
                (onPointClick
                  ? () => {
                      onPointClick(marker.position);
                    }
                  : undefined)
              }
            />
          ))}
      </GoogleMapView>
    </div>
  );
}
