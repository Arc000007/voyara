const day = 86400000;
export function today() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
    new Date(),
  );
}
export function tomorrow() {
  return new Date(Date.parse(today()) + day).toISOString().slice(0, 10);
}
export function nights(start: string, end: string) {
  for (const d of [start, end])
    if (
      !/^\d{4}-\d\d-\d\d$/.test(d) ||
      !Number.isFinite(Date.parse(d)) ||
      new Date(d).toISOString().slice(0, 10) !== d
    )
      return 0;
  const n = (Date.parse(end) - Date.parse(start)) / day;
  return start >= today() && n > 0 && n <= 60 ? n : 0;
}
export const price = (amount: number) => "₹" + amount.toLocaleString("en-IN");
