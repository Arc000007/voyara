import type { Point } from "./geofence";
export const cities: Record<string, Point> = {
  Pune: { latitude: 18.5204, longitude: 73.8567 },
  Kyoto: { latitude: 35.0116, longitude: 135.7681 },
  Mumbai: { latitude: 19.076, longitude: 72.8777 },
  Delhi: { latitude: 28.6139, longitude: 77.209 },
  Bengaluru: { latitude: 12.9716, longitude: 77.5946 },
  Hyderabad: { latitude: 17.385, longitude: 78.4867 },
  Kolkata: { latitude: 22.5726, longitude: 88.3639 },
  Chennai: { latitude: 13.0827, longitude: 80.2707 },
  Jaipur: { latitude: 26.9124, longitude: 75.7873 },
  Panaji: { latitude: 15.4909, longitude: 73.8278 },
  Denpasar: { latitude: -8.65, longitude: 115.2167 },
  Manarola: { latitude: 44.106, longitude: 9.728 },
  Cortina: { latitude: 46.54, longitude: 12.135 },
  Tokyo: { latitude: 35.6762, longitude: 139.6503 },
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
