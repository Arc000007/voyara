export type Point = { latitude: number; longitude: number };
export type Zone = Point & { radius: number; sides: number };
export type VisitState = {
  inside?: boolean;
  since?: number;
  dwelled?: boolean;
  last?: number;
};
export const stale = 45000,
  expiry = 300000;

// Signed inward distance to a circle or the nearest face of a regular polygon.
export function margin(zone: Zone, point: Point) {
  const rad = Math.PI / 180,
    a = zone.latitude * rad,
    b = point.latitude * rad,
    d = (point.longitude - zone.longitude) * rad;
  const h =
    Math.sin((b - a) / 2) ** 2 +
    Math.cos(a) * Math.cos(b) * Math.sin(d / 2) ** 2;
  const distance = 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
  if (!zone.sides) return zone.radius - distance;
  const bearing = Math.atan2(
    Math.sin(d) * Math.cos(b),
    Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d),
  );
  let projection = 0;
  for (let i = 0; i < zone.sides; i++)
    projection = Math.max(
      projection,
      distance * Math.cos(bearing - (2 * Math.PI * i) / zone.sides),
    );
  return zone.radius - projection;
}

export function observe(
  previous: VisitState,
  zone: Zone,
  point: Point,
  accuracy: number,
  time: number,
): { state: VisitState; label: string; event?: string } {
  const gap = margin(zone, point);
  if (
    !Number.isFinite(gap) ||
    !Number.isFinite(accuracy) ||
    accuracy < 0 ||
    Math.abs(gap) <= accuracy + 10
  )
    return {
      state: { inside: previous.inside, dwelled: previous.dwelled },
      label: "Boundary uncertain",
    };
  const inside = gap > 0;
  const continuous =
    previous.inside === inside &&
    previous.last !== undefined &&
    time - previous.last <= stale &&
    time >= previous.last;
  const since = continuous ? (previous.since ?? time) : time;
  const dwell = inside && !previous.dwelled && time - since >= 60000;
  const event =
    inside !== previous.inside
      ? inside
        ? previous.inside === undefined
          ? "Started inside"
          : "Entered"
        : previous.inside
          ? "Exited"
          : undefined
      : dwell
        ? "Dwell · 1 minute"
        : undefined;
  return {
    state: {
      inside,
      since,
      last: time,
      dwelled: inside && (dwell || !!previous.dwelled),
    },
    label: inside ? "Inside" : "Outside",
    event,
  };
}
