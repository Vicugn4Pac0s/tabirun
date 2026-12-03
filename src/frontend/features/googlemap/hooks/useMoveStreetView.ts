import { useCallback } from "react";
import { useGoogleMap } from "../providers/GoogleMapProvider";

const STREET_VIEW_SEARCH_RADIUS_METERS = 50;
const MAX_STREET_VIEW_SNAP_DISTANCE_METERS = 30;

function getDistanceMeters(
  from: google.maps.LatLngLiteral,
  to: google.maps.LatLngLiteral,
) {
  const earthRadiusMeters = 6371000;
  const latDiff = ((to.lat - from.lat) * Math.PI) / 180;
  const lngDiff = ((to.lng - from.lng) * Math.PI) / 180;
  const fromLatRad = (from.lat * Math.PI) / 180;
  const toLatRad = (to.lat * Math.PI) / 180;

  const a =
    Math.sin(latDiff / 2) * Math.sin(latDiff / 2) +
    Math.cos(fromLatRad) *
      Math.cos(toLatRad) *
      Math.sin(lngDiff / 2) *
      Math.sin(lngDiff / 2);

  return 2 * earthRadiusMeters * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export type MoveStreetViewResult = "not_ready" | "unavailable" | "moved";

/**
 * 指定地点付近のStreet Viewへ移動する非同期関数を返す。GoogleMapProvider内で使う。
 * 返した関数は未初期化ならnot_ready、候補なし・30m超・取得や表示の失敗ならunavailable、移動成功ならmovedを返す。
 * 候補なし・30m超・例外時は利用不可状態を立て、移動成功時に解除する。通知は呼出側で行う。
 */
export const useMoveStreetView = () => {
  const { streetViewRef, setStreetViewUnavailable } = useGoogleMap();

  const moveStreetView = useCallback(
    async (
      position: google.maps.LatLng | google.maps.LatLngLiteral,
    ): Promise<MoveStreetViewResult> => {
      if (!streetViewRef.current || typeof window === "undefined") {
        return "not_ready";
      }

      try {
        const requestedPosition =
          position instanceof window.google.maps.LatLng
            ? position.toJSON()
            : position;

        const streetViewService = new window.google.maps.StreetViewService();
        const panorama =
          await new Promise<google.maps.StreetViewPanoramaData | null>(
            (resolve) => {
              void streetViewService.getPanorama(
                {
                  location: requestedPosition,
                  radius: STREET_VIEW_SEARCH_RADIUS_METERS,
                },
                (data, status) => {
                  if (
                    status === window.google.maps.StreetViewStatus.OK &&
                    data?.location?.latLng
                  ) {
                    resolve(data);
                    return;
                  }

                  resolve(null);
                },
              );
            },
          );

        const resolvedPosition = panorama?.location?.latLng?.toJSON();
        if (
          resolvedPosition &&
          getDistanceMeters(requestedPosition, resolvedPosition) <=
            MAX_STREET_VIEW_SNAP_DISTANCE_METERS
        ) {
          streetViewRef.current.setPosition(resolvedPosition);
          streetViewRef.current.setVisible(true);
          setStreetViewUnavailable(false);
          return "moved";
        }
      } catch {
        // 取得・表示の例外も、候補なしと同じ利用不可として扱う。
      }
      setStreetViewUnavailable(true);
      return "unavailable";
    },
    [setStreetViewUnavailable, streetViewRef],
  );

  return moveStreetView;
};
