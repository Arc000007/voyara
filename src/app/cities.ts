import type { Point } from "./geofence";
export const cities: Record<string, Point> = {
  Pune: { latitude: 18.5204, longitude: 73.8567 },
  Kyoto: { latitude: 35.0116, longitude: 135.7681 },
  Paris: { latitude: 48.8566, longitude: 2.3522 },
};
export const sectors = ["NW", "N", "NE", "W", "Centre", "E", "SW", "S", "SE"];
export const categories = [
  "Crime",
  "Transport",
  "Weather",
  "Health",
  "Public safety",
];
