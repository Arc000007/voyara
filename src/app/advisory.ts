const signals: [string, RegExp][] = [
  ["Crime", /\b(theft|robbery|assault|pickpocket(?:ing)?|burglary|fraud)\b/i],
  [
    "Weather",
    /\b(storm|flash flood|flooding|heavy rain|cyclone|typhoon|blizzard|heatwave)\b/i,
  ],
  ["Health", /\b(outbreak|disease|hospital|contaminated water|health)\b/i],
  [
    "Transport",
    /\b(airport|flight|train|railway|bus|road|metro|bridge|traffic|transit)\b/i,
  ],
  [
    "Public safety",
    /\b(evacuation|evacuate|shelter in place|fire|earthquake|landslide|explosion)\b/i,
  ],
];
export function classify(headline: string) {
  const topics = signals.flatMap(([name, pattern]) =>
    pattern.test(headline) ? [name] : [],
  );
  const critical = headline.match(
    /\b(evacuate now|immediate evacuation|evacuation order|shelter in place|life[- ]threatening|flash flood warning|tsunami warning)\b/i,
  )?.[0];
  const ambiguous =
    /\b(no|not|false|drill|exercise|test|lifted|cancelled|canceled|ended|expired|rescind\w*)\b/i.test(
      headline,
    );
  return { topics, critical: ambiguous ? undefined : critical };
}
export const day = 86400000;
export const freshFor = 300000;
export function recent(time: number, now: number) {
  return Number.isFinite(time) && time <= now && now - time < day;
}
export function sourceHost(source: string) {
  try {
    const parsed = new URL(source);
    return parsed.protocol === "https:" && !parsed.username && !parsed.password
      ? parsed.hostname
      : "";
  } catch {
    return "";
  }
}
