"use client";

import {
  createContext,
  useContext,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

type MapContextValue = {
  map: google.maps.Map | null;
  setMap: Dispatch<SetStateAction<google.maps.Map | null>>;
  streetViewRef: React.MutableRefObject<google.maps.StreetViewPanorama | null>;
  streetViewPosition: google.maps.LatLngLiteral | null;
  setStreetViewPosition: Dispatch<
    SetStateAction<google.maps.LatLngLiteral | null>
  >;
  streetViewPov: google.maps.StreetViewPov | null;
  setStreetViewPov: Dispatch<SetStateAction<google.maps.StreetViewPov | null>>;
  streetViewUnavailable: boolean;
  setStreetViewUnavailable: Dispatch<SetStateAction<boolean>>;
};

const GoogleMapContext = createContext<MapContextValue | null>(null);

type Props = {
  children: ReactNode;
};

/**
 * 地図とStreet Viewの参照・位置・向き・利用不可状態を子孫で共有する。
 * 地図とパノラマのインスタンス生成は子コンポーネント側で行う。
 */
export const GoogleMapProvider = ({ children }: Props) => {
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [streetViewPosition, setStreetViewPosition] =
    useState<google.maps.LatLngLiteral | null>(null);
  const [streetViewPov, setStreetViewPov] =
    useState<google.maps.StreetViewPov | null>(null);
  const [streetViewUnavailable, setStreetViewUnavailable] = useState(false);
  const streetViewRef = useRef<google.maps.StreetViewPanorama | null>(null);

  const value = useMemo(
    () => ({
      map,
      setMap,
      streetViewRef,
      streetViewPosition,
      setStreetViewPosition,
      streetViewPov,
      setStreetViewPov,
      streetViewUnavailable,
      setStreetViewUnavailable,
    }),
    [map, streetViewPosition, streetViewPov, streetViewUnavailable],
  );

  return (
    <GoogleMapContext.Provider value={value}>
      {children}
    </GoogleMapContext.Provider>
  );
};

/** 地図の共有状態を取得し、GoogleMapProviderの外ではnullを返す。 */
export const useOptionalGoogleMap = () => useContext(GoogleMapContext);

/** 地図の共有状態を取得する。GoogleMapProviderの外で呼ぶとエラーになる。 */
export const useGoogleMap = () => {
  const context = useOptionalGoogleMap();

  if (!context) {
    throw new Error("useGoogleMap must be used within GoogleMapProvider");
  }

  return context;
};
