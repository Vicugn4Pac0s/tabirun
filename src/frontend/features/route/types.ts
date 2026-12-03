export type RouteMapMarker = {
  id: string;
  position: google.maps.LatLngLiteral;
  label: string;
  title: string;
  color?: string;
  isSelected?: boolean;
  onClick?: () => void;
};
