"use client";

import AdvancedMarker from "./AdvancedMarker";

type StreetViewMarkerProps = {
  map: google.maps.Map | null;
  position: google.maps.LatLngLiteral | null;
  heading: number | null;
  color?: string;
  size?: number;
  borderColor?: string;
  title?: string;
};

/**
 * 指定位置に方角を示すマーカーを描画する。headingは北を0度とする時計回りの角度。
 * sizeは中央の点の直径（px）。必要な値が揃わない場合やsizeが正の有限値でない場合は表示しない。
 */
export function StreetViewMarker({
  map,
  position,
  heading,
  color = "hsl(var(--primary))",
  size = 20,
  borderColor = "white",
  title,
}: StreetViewMarkerProps) {
  if (
    !map ||
    !position ||
    heading === null ||
    !Number.isFinite(size) ||
    size <= 0
  ) {
    return null;
  }

  const center = size / 2;
  const radius = size * 0.8;
  const radians = (heading * Math.PI) / 180;

  return (
    // 地点マーカー（既定0）より前面に固定し、画面上の上下位置による重なり順の逆転を防ぐ。
    <AdvancedMarker map={map} position={position} title={title} zIndex={1}>
      <div
        className="relative"
        style={{ top: center, width: size, height: size }}
      >
        <div
          className="absolute inset-0 box-border rounded-full border-solid"
          style={{
            backgroundColor: color,
            borderColor,
            borderWidth: size / 10,
            boxShadow: `0 0 ${size / 4}px ${color}`,
          }}
        />
        <div
          className="pointer-events-none absolute h-0 w-0 border-solid border-x-transparent"
          style={{
            borderLeftWidth: size * 0.3,
            borderRightWidth: size * 0.3,
            borderBottomWidth: size / 2,
            borderBottomColor: color,
            // 北0度を上に：x=sin, y=-cos
            left: center + radius * Math.sin(radians),
            top: center - radius * Math.cos(radians),
            transform: `translate(-50%, -50%) rotate(${heading}deg)`,
          }}
        />
      </div>
    </AdvancedMarker>
  );
}
export default StreetViewMarker;
