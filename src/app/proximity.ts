export const categories = {
  "Essential services":
    'amenity~"^(hospital|clinic|pharmacy|police|fire_station|drinking_water|toilets)$"',
  Heritage: "historic",
  Attractions: 'tourism="attraction"',
  Museums: 'tourism="museum"',
  Lodging: 'tourism~"^(hotel|hostel|guest_house|motel)$"',
  Food: 'amenity~"^(restaurant|cafe|fast_food|food_court)$"',
  Retail: "shop",
  Leisure: "leisure",
};
export type Category = keyof typeof categories;
export function query(
  category: Category,
  lat: number,
  lon: number,
  radius: number,
) {
  return (
    "[out:json][timeout:15];nwr(around:" +
    (radius + 85) +
    "," +
    lat.toFixed(3) +
    "," +
    lon.toFixed(3) +
    ")[" +
    categories[category] +
    "][name];out center 500;"
  );
}
type Point = { lat: number; lon: number };
export function rank(
  elements: (Partial<Point> & {
    center?: Point;
    tags?: Record<string, string>;
  })[],
  lat: number,
  lon: number,
  radius: number,
) {
  const rad = Math.PI / 180;
  return elements
    .flatMap((e) => {
      const { lat: y, lon: x } = e.center ?? e;
      const name = e.tags?.name;
      if (
        !name ||
        typeof name !== "string" ||
        typeof x !== "number" ||
        typeof y !== "number" ||
        Math.abs(y) > 90 ||
        Math.abs(x) > 180
      )
        return [];
      const d = (x - lon) * rad,
        a = lat * rad,
        b = y * rad;
      const h =
        Math.sin((b - a) / 2) ** 2 +
        Math.cos(a) * Math.cos(b) * Math.sin(d / 2) ** 2;
      const distance = 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
      if (!(distance <= radius)) return [];
      const bearing = Math.atan2(
        Math.sin(d) * Math.cos(b),
        Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d),
      );
      const kind =
        e.tags?.amenity ??
        e.tags?.tourism ??
        e.tags?.historic ??
        e.tags?.shop ??
        e.tags?.leisure;
      return [
        {
          name,
          kind: String(kind ?? "Place").replaceAll("_", " "),
          x,
          y,
          distance,
          left: 50 + (45 * Math.sin(bearing) * distance) / radius,
          top: 50 - (45 * Math.cos(bearing) * distance) / radius,
        },
      ];
    })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 12);
}
