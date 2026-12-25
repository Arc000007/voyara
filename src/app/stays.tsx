import { db } from "./identity";
import { places, src } from "./places";
import { nights, today, tomorrow, price } from "./dates";
import { BedDouble, ArrowUpRight } from "lucide-react";
type Hotel = {
  id: string;
  name: string;
  destination: string;
  address: string;
  description: string;
  published: boolean;
  website: string | null;
};
type Room = {
  id: string;
  hotel: string;
  label: string;
  capacity: number;
  rate: number;
  active: boolean;
  available: boolean;
};
type Query = {
  destination?: string;
  q?: string;
  arrival?: string;
  departure?: string;
  guests?: string;
  budget?: string;
  status?: string;
};
function Post({
  action,
  id,
  children,
}: {
  action: string;
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <form method="post" action="/reservations">
      <input type="hidden" name="action" value={action} />
      <input type="hidden" name="id" value={id} />
      {children}
    </form>
  );
}
function Destination({
  value,
  all = false,
}: {
  value?: string;
  all?: boolean;
}) {
  return (
    <label>
      Destination
      <select name="destination" required={!all} defaultValue={value}>
        {all && <option value="">All destinations</option>}
        {places.map(([name, country]) => (
          <option key={name} value={name}>
            {name}, {country}
          </option>
        ))}
      </select>
    </label>
  );
}
function Dates({
  arrival,
  departure,
  guests,
}: {
  arrival: string;
  departure: string;
  guests: number;
}) {
  return (
    <>
      <label>
        Check-in
        <input
          name="arrival"
          type="date"
          required
          defaultValue={arrival}
          min={today()}
        />
      </label>
      <label>
        Check-out
        <input
          name="departure"
          type="date"
          required
          defaultValue={departure}
          min={tomorrow()}
        />
      </label>
      <label>
        Guests
        <input
          name="guests"
          type="number"
          min={1}
          max={20}
          defaultValue={guests}
          required
        />
      </label>
    </>
  );
}
function Property({ h }: { h?: Hotel }) {
  return (
    <Post action="hotel" id={h?.id}>
      <label>
        Property name
        <input required name="name" maxLength={100} defaultValue={h?.name} />
      </label>
      {h ? (
        <input type="hidden" name="destination" value={h.destination} />
      ) : (
        <Destination />
      )}
      <label>
        Street address
        <input
          required
          name="address"
          maxLength={200}
          defaultValue={h?.address}
        />
      </label>
      <label>
        Details and amenities
        <textarea
          name="description"
          required
          maxLength={800}
          defaultValue={h?.description}
        />
      </label>
      <button>Save property</button>
    </Post>
  );
}
function Unit({ hotel, r }: { hotel: string; r?: Room }) {
  return (
    <Post action="room" id={r?.id}>
      <input type="hidden" name="hotel" value={hotel} />
      <label>
        Room name or number
        <input name="label" required maxLength={80} defaultValue={r?.label} />
      </label>
      <label>
        Max guests
        <input
          name="capacity"
          type="number"
          min={1}
          max={20}
          required
          defaultValue={r?.capacity}
        />
      </label>
      <label>
        Nightly rate (₹)
        <input
          name="rate"
          type="number"
          min={1}
          max={1000000}
          required
          defaultValue={r?.rate}
        />
      </label>
      <button>Save room</button>
    </Post>
  );
}
export async function Stays({
  admin,
  params,
  guest = false,
}: {
  admin: boolean;
  params: Query;
  guest?: boolean;
}) {
  const {
    destination = "",
    q = "",
    arrival = today(),
    departure = tomorrow(),
    budget = "",
  } = params;
  const guests = Number(params.guests || 1),
    count = nights(arrival, departure);
  const valid =
    count &&
    Number.isInteger(guests) &&
    guests >= 1 &&
    guests <= 20 &&
    (!budget || Number(budget) > 0);
  const hotels: Hotel[] = (
    await db.query(
      `SELECT * FROM "Hotel" WHERE ($1 AND website IS NULL OR NOT $1 AND published) AND ($2='' OR destination=$2) AND (name||' '||address||' '||description||' '||destination) ILIKE '%'||$3||'%' ORDER BY website NULLS FIRST,name`,
      [admin, destination, q],
    )
  ).rows;
  const rooms: Room[] = admin
    ? (await db.query('SELECT * FROM "Room" ORDER BY label')).rows
    : valid
      ? (
          await db.query(
            `SELECT r.*,NOT EXISTS(SELECT 1 FROM "Booking" b WHERE b.room=r.id AND b.status IN ('Confirmed','Checked in') AND b.arrival<$2 AND b.departure>$1) AS available FROM "Room" r WHERE active AND capacity>=$3 AND rate<=$4 ORDER BY rate`,
            [arrival, departure, guests, Number(budget) || 1000000],
          )
        ).rows
      : [];
  const matches = hotels.filter(
    (h) =>
      admin ||
      (h.website && !budget) ||
      rooms.some((r) => r.hotel === h.id && r.available),
  );
  return (
    <div className="stays">
      {admin && (
        <section>
          <h2>Add a hotel</h2>
          <p>
            Only list properties you manage. Each room is one bookable unit. Add
            rooms before publishing.
          </p>
          <Property />
        </section>
      )}
      <section>
        <h2>{admin ? "Manage properties" : "Find your stay"}</h2>
        <form method="get">
          <input
            type="hidden"
            name="section"
            value={admin ? "Hotels" : "Stays"}
          />
          <Destination all value={destination} />
          <label>
            Hotel or amenity
            <input
              name="q"
              defaultValue={q}
              placeholder="Name, area or amenity"
            />
          </label>
          {!admin && (
            <>
              <Dates arrival={arrival} departure={departure} guests={guests} />
              <label>
                Max ₹ per night
                <input
                  type="number"
                  min="1"
                  name="budget"
                  defaultValue={budget}
                  placeholder="Any budget"
                />
              </label>
            </>
          )}
          <button>Search</button>
        </form>
        {!admin && (
          <p>
            Stays of 1–60 nights · Dates use India time. Directory links have no
            live rates. Set a budget to show only available Voyara rooms.
          </p>
        )}
      </section>
      {!valid && !admin ? (
        <section>Choose valid dates and guests.</section>
      ) : !matches.length ? (
        <section>
          {admin
            ? "No managed properties match these filters."
            : "No matching stays. Try other dates or clear your filters."}
        </section>
      ) : (
        matches.map((h) => {
          const units = rooms.filter(
            (r) => r.hotel === h.id && (admin || r.available),
          );
          const idx = places.findIndex((p) => p[0] === h.destination);
          return (
            <section key={h.id}>
              <div
                className="property"
                style={{
                  backgroundImage:
                    "linear-gradient(0deg,#071528bb,transparent),url(" +
                    src(idx) +
                    ")",
                }}
              >
                <small>{h.destination} · Destination photo</small>
                <h2>{h.name}</h2>
              </div>
              <p>{h.address}</p>
              <p>{h.description}</p>
              {h.website ? (
                <a href={h.website} target="_blank" rel="noopener noreferrer">
                  Check directly with the hotel <ArrowUpRight />
                </a>
              ) : admin ? (
                <>
                  <strong>{h.published ? "Published" : "Unpublished"}</strong>
                  <details>
                    <summary>Edit property</summary>
                    <Property h={h} />
                  </details>
                  <Post action="publish" id={h.id}>
                    <input
                      type="hidden"
                      name="active"
                      value={h.published ? "no" : "yes"}
                    />
                    <button
                      disabled={!h.published && !units.some((u) => u.active)}
                    >
                      {h.published ? "Archive hotel" : "Publish hotel"}
                    </button>
                  </Post>
                  <details>
                    <summary>Add room</summary>
                    <Unit hotel={h.id} />
                  </details>
                </>
              ) : null}
              {units.map((r) => (
                <details key={r.id}>
                  <summary>
                    <BedDouble /> {r.label} · Up to {r.capacity} guests ·{" "}
                    {price(r.rate)} / night{" "}
                    {admin
                      ? r.active
                        ? "· Open"
                        : "· Paused"
                      : "· Review stay"}
                  </summary>
                  {admin ? (
                    <>
                      <Unit hotel={h.id} r={r} />
                      <Post action="toggle" id={r.id}>
                        <input
                          type="hidden"
                          name="active"
                          value={r.active ? "no" : "yes"}
                        />
                        <button>
                          {r.active ? "Pause room" : "Reopen room"}
                        </button>
                      </Post>
                    </>
                  ) : (
                    <>
                      <p>
                        {arrival} → {departure} · {guests}{" "}
                        {guests === 1 ? "guest" : "guests"}
                      </p>
                      <h3>
                        {count} {count === 1 ? "night" : "nights"} ·{" "}
                        {price(count * r.rate)} total
                      </h3>
                      <p>
                        Local Voyara reservation. Pay at the property. No online
                        charge or external hotel notification.
                      </p>
                      {guest ? (
                        <a href="/login">Traveller sign in to reserve →</a>
                      ) : (
                        <Post action="reserve" id={r.id}>
                          {Object.entries({
                            arrival,
                            departure,
                            guests,
                            rate: r.rate,
                          }).map(([key, value]) => (
                            <input
                              key={key}
                              type="hidden"
                              name={key}
                              value={value}
                            />
                          ))}
                          <button>Confirm reservation</button>
                        </Post>
                      )}
                    </>
                  )}
                </details>
              ))}
            </section>
          );
        })
      )}
    </div>
  );
}
export async function Bookings({
  admin,
  owner,
  params,
}: {
  admin: boolean;
  owner: string;
  params: Query;
}) {
  const rows = (
    await db.query(
      `SELECT b.id,b.status,b.guests,b.arrival::text,b.departure::text,b.rate,(b.departure-b.arrival)*b.rate AS total,h.name,h.address,r.label,u.email FROM "Booking" b JOIN "Room" r ON r.id=b.room JOIN "Hotel" h ON h.id=r.hotel JOIN "User" u ON u.id=b.owner WHERE ($1 OR b.owner=$2) AND ($3='' OR b.status=$3) AND (h.name||' '||h.destination||' '||b.id::text||' '||u.email) ILIKE '%'||$4||'%' ORDER BY b.created DESC`,
      [admin, owner, params.status || "", params.q || ""],
    )
  ).rows;
  return (
    <div className="stays">
      <section>
        <form>
          <input type="hidden" name="section" value="Bookings" />
          <label>
            Search bookings
            <input
              name="q"
              placeholder="Hotel or reference"
              defaultValue={params.q}
            />
          </label>
          <label>
            Status
            <select name="status" defaultValue={params.status}>
              <option value="">All statuses</option>
              {["Confirmed", "Checked in", "Completed", "Cancelled"].map(
                (s) => (
                  <option key={s}>{s}</option>
                ),
              )}
            </select>
          </label>
          <button>Filter</button>
        </form>
        {!rows.length && <p>No matching reservations.</p>}
        {!admin && <a href="?section=Stays">Find a stay →</a>}
      </section>
      {rows.map((b) => (
        <section key={b.id}>
          <small>
            {b.status} · {b.id}
          </small>
          <h2>{b.name}</h2>
          <p>
            {b.address} · {b.label}
          </p>
          {admin && <p>{b.email}</p>}
          <p>
            {b.arrival} → {b.departure} · {b.guests}{" "}
            {b.guests === 1 ? "guest" : "guests"}
          </p>
          <b>
            {price(b.total)} ·{" "}
            {b.status === "Cancelled" ? "Cancelled" : "Pay at property"}
          </b>
          {b.status === "Confirmed" && (admin || b.arrival >= today()) && (
            <>
              {!admin && (
                <details>
                  <summary>Change dates or guests</summary>
                  <p>
                    Original rate of {price(b.rate)} per night applies to the
                    new dates.
                  </p>
                  <Post action="amend" id={b.id}>
                    <Dates {...b} />
                    <button>Update stay</button>
                  </Post>
                </details>
              )}
              <details>
                <summary>Cancel reservation</summary>
                <Post action="cancel" id={b.id}>
                  <button className="danger">Confirm cancellation</button>
                </Post>
              </details>
              {admin && b.arrival <= today() && b.departure > today() && (
                <Post action="checkin" id={b.id}>
                  <button>Check in guest</button>
                </Post>
              )}
            </>
          )}
          {admin && b.status === "Checked in" && (
            <Post action="complete" id={b.id}>
              <button>Check out guest</button>
            </Post>
          )}
        </section>
      ))}
    </div>
  );
}
