import { db } from "./identity";

// Only these original directory records may supply an external link.
const directory = [
  ["Kyoto", "Aman Kyoto", "https://www.aman.com/resorts/aman-kyoto"],
  ["Paris", "Ritz Paris", "https://www.ritzparis.com/"],
  [
    "Bali",
    "Four Seasons Resort Bali at Sayan",
    "https://www.fourseasons.com/sayan/",
  ],
  [
    "Manarola",
    "Hotel Marina Piccola",
    "https://www.hotelmarinapiccola.com/en/",
  ],
  ["Dolomites", "Hotel Pragser Wildsee", "https://www.lagodibraies.com/en/"],
];
export function knownProperty(h: {
  name: string;
  destination: string;
  website: string | null;
}) {
  return (
    h.website === null ||
    directory.some(
      ([city, name, url]) =>
        h.destination === city && h.name === name && h.website === url,
    )
  );
}
// Local legacy inventory may have no quote date. Never treat it as a live supplier quote.
export const usableRate =
  "(r.quoted IS NULL OR r.quoted BETWEEN now()-interval '30 days' AND now())";
export async function availableRooms(
  arrival: string,
  departure: string,
  guests: number,
  budget: number,
  destination = "",
) {
  return (
    await db.query(
      `SELECT r.*,h.name,h.destination,true AS available FROM "Room" r
 JOIN "Hotel" h ON h.id=r.hotel WHERE h.published AND h.website IS NULL
 AND r.active AND ${usableRate} AND capacity>=$3 AND rate<=$4 AND ($5='' OR h.destination=$5)
 AND NOT EXISTS(SELECT 1 FROM "Booking" b WHERE b.room=r.id AND b.status IN ('Confirmed','Checked in')
 AND b.arrival<$2 AND b.departure>$1) ORDER BY rate,r.id`,
      [arrival, departure, guests, budget, destination],
    )
  ).rows;
}
