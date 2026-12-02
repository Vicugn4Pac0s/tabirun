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

type UseMoveStreetViewOptions = {
  onError?: (message: string) => void;
};

/**
 * 指定地点付近のStreet Viewへ移動する非同期関数を返す。GoogleMapProvider内で使う。
 * 返した関数は未初期化・候補なし・候補が30m超・取得や表示の失敗時はfalse、表示を更新したらtrueを返す。
 * 候補なし・30m超・例外発生時は利用不可状態を立ててonErrorを通知し、移動成功時に解除する。
 */
export const useMoveStreetView = ({
  onError,
}: UseMoveStreetViewOptions = {}) => {
  const { streetViewRef, setStreetViewUnavailable } = useGoogleMap();

  const moveStreetView = useCallback(
    async (position: google.maps.LatLng | google.maps.LatLngLiteral) => {
      if (!streetViewRef.current || typeof window === "undefined") {
        return false;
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
          return true;
        }
      } catch {
        // 取得・表示の例外も、候補なしと同じ失敗通知へまとめる。
      }
      setStreetViewUnavailable(true);
      onError?.(
        "この地点ではStreet Viewを表示できません。道路沿いなど、Street Viewに対応した地点を選んでください。",
      );
      return false;
    },
    [onError, setStreetViewUnavailable, streetViewRef],
  );

  return moveStreetView;
};
