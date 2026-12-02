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

type GoogleMapContextValue = {
  map: google.maps.Map | null;
  setMap: Dispatch<SetStateAction<google.maps.Map | null>>;
  streetViewRef: React.MutableRefObject<google.maps.StreetViewPanorama | null>;
  setStreetViewPosition: Dispatch<
    SetStateAction<google.maps.LatLngLiteral | null>
  >;
  setStreetViewPov: Dispatch<SetStateAction<google.maps.StreetViewPov | null>>;
  setStreetViewUnavailable: Dispatch<SetStateAction<boolean>>;
};

const GoogleMapContext = createContext<GoogleMapContextValue | null>(null);
const StreetViewStateContext = createContext<{
  position: google.maps.LatLngLiteral | null;
  pov: google.maps.StreetViewPov | null;
  unavailable: boolean;
} | null>(null);

type GoogleMapProviderProps = {
  children: ReactNode;
};

/**
 * 地図の参照・更新関数を共有する。高頻度で変わる位置・向きは別Contextで購読する。
 * 地図とパノラマのインスタンス生成は子コンポーネント側で行う。
 */
export const GoogleMapProvider = ({ children }: GoogleMapProviderProps) => {
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [streetViewPosition, setStreetViewPosition] =
    useState<google.maps.LatLngLiteral | null>(null);
  const [streetViewPov, setStreetViewPov] =
    useState<google.maps.StreetViewPov | null>(null);
  const [streetViewUnavailable, setStreetViewUnavailable] = useState(false);
  const streetViewRef = useRef<google.maps.StreetViewPanorama | null>(null);

  const mapContextValue = useMemo(
    () => ({
      map,
      setMap,
      streetViewRef,
      setStreetViewPosition,
      setStreetViewPov,
      setStreetViewUnavailable,
    }),
    [map],
  );

  const streetViewState = useMemo(
    () => ({
      position: streetViewPosition,
      pov: streetViewPov,
      unavailable: streetViewUnavailable,
    }),
    [streetViewPosition, streetViewPov, streetViewUnavailable],
  );

  return (
    <GoogleMapContext.Provider value={mapContextValue}>
      <StreetViewStateContext.Provider value={streetViewState}>
        {children}
      </StreetViewStateContext.Provider>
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

/** Street Viewの位置・向き・利用可否の変更を購読する。GoogleMapProvider内で使う。 */
export function useStreetViewState() {
  const state = useContext(StreetViewStateContext);
  if (!state) {
    throw new Error("useStreetViewState must be used within GoogleMapProvider");
  }
  return state;
}
