import DirectoryQuote from "./directory-quote";
import ReplayStay from "./replay-stay";
import { reviewedPayee } from "./vendor";
import { availableRooms, knownProperty, usableRate } from "./inventory";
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
  amenities: string[];
  city: string;
  hasphoto: boolean;
  revised: Date | null;
  vendor: { brand: string; payee: string | null } | null;
};
type Room = {
  id: string;
  hotel: string;
  label: string;
  capacity: number;
  rate: number;
  active: boolean;
  available: boolean;
  quoted: Date | null;
  usable?: boolean;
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
    <form
      method="post"
      encType={action === "hotel" ? "multipart/form-data" : undefined}
      action="/reservations"
    >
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
        City or locality
        <input name="city" maxLength={80} defaultValue={h?.city} />
      </label>
      <label>
        Amenities, comma separated
        <input
          name="amenities"
          maxLength={690}
          defaultValue={h?.amenities.join(", ")}
        />
      </label>
      <label>
        Property photo · JPEG or PNG up to 3 MB
        <input type="file" name="photo" accept="image/jpeg,image/png" />
      </label>
      {h?.hasphoto && (
        <label>
          Remove photo
          <input type="checkbox" name="removePhoto" value="yes" />
        </label>
      )}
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
      `SELECT h.id,h.name,h.address,h.description,h.destination,h.published,h.website,h.city,h.amenities,h.revised,h.photo IS NOT NULL AS hasphoto,
(SELECT json_build_object('brand',v.brand,'payee',${reviewedPayee}) FROM "Vendor" v JOIN "User" u ON u.id=v.owner WHERE v.hotel=h.id AND v.state='Verified' AND u.duty='VENDOR' AND u.status='ACTIVE') AS vendor
FROM "Hotel" h WHERE ($1 AND website IS NULL OR NOT $1 AND published) AND ($2='' OR destination=$2) AND (name||' '||address||' '||description||' '||destination||' '||city||' '||array_to_string(amenities,',')) ILIKE '%'||$3||'%' ORDER BY website NULLS FIRST,name`,
      [admin, destination, q],
    )
  ).rows.filter(knownProperty);
  const rooms: Room[] = admin
    ? (
        await db.query(
          `SELECT r.*,${usableRate} AS usable FROM "Room" r ORDER BY label`,
        )
      ).rows
    : valid
      ? await availableRooms(
          arrival,
          departure,
          guests,
          Number(budget) || 1000000,
        )
      : [];
  const directory = admin
    ? (
        await db.query(
          `SELECT id,name,destination,website FROM "Hotel" WHERE published AND website IS NOT NULL ORDER BY name`,
        )
      ).rows.filter(knownProperty)
    : [];
  const snapshots =
    !admin && valid && !budget
      ? (
          await db.query(
            `SELECT hotel,website,total,observed,ceil(extract(epoch from (observed+interval '15 minutes'-now()))*1000)::int AS remaining FROM "DirectoryQuote" WHERE arrival=$1 AND departure=$2 AND guests=$3 AND observed>now()-interval '15 minutes' AND observed<=now()`,
            [arrival, departure, guests],
          )
        ).rows
      : [];
  const matches = hotels
    .filter((h) => places.some(([place]) => place === h.destination))
    .filter(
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
          {directory.length > 0 && (
            <details>
              <summary>Record a directory quote</summary>
              <p>
                Check the official hotel site first. Each property keeps one
                observation for 15 minutes. Voyara never books directory stock.
              </p>
              {directory.map((h) => (
                <details key={h.id}>
                  <summary>
                    {h.name} · {h.destination}
                  </summary>
                  <a href={h.website} rel="noreferrer" target="_blank">
                    Check hotel website
                  </a>
                  <Post action="recordQuote" id={h.id}>
                    <Dates
                      arrival={today()}
                      departure={tomorrow()}
                      guests={1}
                    />
                    <label>
                      Checked at (UTC)
                      <input type="datetime-local" name="observed" required />
                    </label>
                    <label>
                      Stay total including taxes (₹)
                      <input
                        type="number"
                        min="1"
                        max="60000000"
                        name="total"
                      />
                    </label>
                    <label>
                      <input type="checkbox" name="soldOut" value="yes" />
                      Sold out for this search
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        name="confirmed"
                        value="yes"
                        required
                      />
                      I checked these dates and guests on the hotel website
                    </label>
                    <button>Record quote</button>
                  </Post>
                  <Post action="clearQuote" id={h.id}>
                    <button>Remove quote</button>
                  </Post>
                </details>
              ))}
            </details>
          )}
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
            Hotel, city or amenity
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
          const quote = snapshots.find(
            (r) => r.hotel === h.id && r.website === h.website,
          );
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
                    (h.hasphoto ? "/property-photo?id=" + h.id : src(idx)) +
                    ")",
                }}
              >
                <small>
                  {h.destination} ·{" "}
                  {h.hasphoto ? "Property photo" : "Destination photo"}
                </small>
                <h2>{h.name}</h2>
              </div>
              <p>
                {h.city && h.city + " · "}
                {h.address}
              </p>
              {h.amenities.length > 0 && <p>{h.amenities.join(" · ")}</p>}
              <small>
                {h.website
                  ? "Hotel directory · " +
                    new URL(h.website).hostname +
                    (quote ? " · External booking" : " · Availability unknown")
                  : "Local inventory · " +
                    (h.revised
                      ? "Updated " + h.revised.toISOString().slice(0, 10)
                      : "Update time unknown")}
              </small>
              {!h.website && (
                <p>
                  {h.vendor
                    ? "Reviewed vendor · " +
                      h.vendor.brand +
                      (h.vendor.payee
                        ? " · Account-linked payee " + h.vendor.payee
                        : " · Payee unverified")
                    : "No verified vendor"}{" "}
                  · Online payments disabled
                </p>
              )}
              {quote && (
                <DirectoryQuote
                  key={quote.observed.toISOString()}
                  observed={quote.observed.toISOString()}
                  total={quote.total}
                  remaining={quote.remaining}
                />
              )}
              <p>{h.description}</p>
              {!h.website && h.published && (
                <a href={"/api/metadata?hotel=" + h.id}>
                  Download public metadata
                </a>
              )}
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
                      {!r.usable && (
                        <p>
                          Rate hidden. Save a current rate to show this room
                          again.
                        </p>
                      )}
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
                        Administrator-set local INR rate{" "}
                        {r.quoted
                          ? "set " + r.quoted.toISOString().slice(0, 10)
                          : "· date unknown"}
                        . {((count * r.rate) / 10000).toFixed(4)} test SOL at a
                        simulated ₹10,000 per test SOL. No market rate or token
                        transfer.
                      </p>
                      <p>
                        Free cancellation through your arrival day (India time)
                        before check-in. Local Voyara reservation. Pay at the
                        property. No online charge or external hotel
                        notification.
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
                          <label>
                            Special requests (optional, not guaranteed)
                            <input name="requests" maxLength={400} />
                          </label>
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
      `SELECT (SELECT ${reviewedPayee} FROM "Vendor" v JOIN "User" seller ON seller.id=v.owner WHERE v.hotel=h.id AND v.state='Verified' AND seller.status='ACTIVE' AND seller.duty='VENDOR' AND v.verified<=b.created AND v.owner<>b.owner) AS payee,EXISTS(SELECT 1 FROM "Vendor" v JOIN "User" vendor ON vendor.id=v.owner WHERE v.hotel=h.id AND v.state='Verified' AND vendor.status='ACTIVE' AND vendor.duty='VENDOR' AND v.verified<=b.created AND v.owner<>b.owner) AS reviewed,b.id,b.confirmation,b.requests,b.status,b.guests,b.arrival::text,b.departure::text,b.rate,(b.departure-b.arrival)*b.rate AS total,h.name,h.address,r.label,u.email FROM "Booking" b JOIN "Room" r ON r.id=b.room JOIN "Hotel" h ON h.id=r.hotel JOIN "User" u ON u.id=b.owner WHERE ($1 OR b.owner=$2) AND ($3='' OR b.status=$3) AND (h.name||' '||h.destination||' '||b.id::text||' '||u.email) ILIKE '%'||$4||'%' ORDER BY b.created DESC`,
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
          {b.reviewed && (
            <p>
              {b.payee
                ? "Account-linked payee · " + b.payee
                : "Payee unverified"}{" "}
              · No online payment
            </p>
          )}
          {!admin &&
            b.reviewed &&
            ["Completed", "Checked in"].includes(b.status) && (
              <details>
                <summary>Dispute this stay</summary>
                <form action="/actions" method="post">
                  <input type="hidden" name="section" value="Disputes" />
                  <input type="hidden" name="id" value={b.id} />
                  <label>
                    Reason
                    <input name="reason" required maxLength={500} />
                  </label>
                  <button name="action" value="openDispute">
                    Open dispute
                  </button>
                </form>
              </details>
            )}
          {!admin &&
            b.reviewed &&
            b.confirmation &&
            b.status === "Completed" && <ReplayStay id={b.id} />}
          {b.requests && <p>Requested · {b.requests}</p>}
          {b.confirmation && (
            <details>
              <summary>Original confirmation</summary>
              <p>
                {b.confirmation.property} · {b.confirmation.room}
              </p>
              <p>
                {b.confirmation.arrival} → {b.confirmation.departure} ·{" "}
                {b.confirmation.guests} guests ·{" "}
                {price(b.confirmation.totalInr)}
              </p>
              <p>
                At booking · {b.confirmation.issued}. Later changes and
                cancellations appear separately.
              </p>
              <a
                download={"voyara-" + b.id + ".json"}
                href={
                  "data:application/json;charset=utf-8," +
                  encodeURIComponent(JSON.stringify(b.confirmation, null, 2))
                }
              >
                Download confirmation
              </a>
            </details>
          )}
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
