import SolanaPanel from "./solana-panel";
import Market from "./market";
import Disputes from "./disputes";
import Planner from "./planner";
import Alerts from "./alerts";
import Vendors from "./vendors";
import Complaints from "./complaints";
import Incidents from "./incidents";
import Safety from "./safety";
import Zones from "./zones";
import Nearby from "./nearby";
import Verify from "./verify";
import Visits from "./visits";
import Wallets from "./wallets";
import { accessZones, duties, zones } from "./access";
import Assistant from "./intelligence/assistant";
import { Sparkles } from "lucide-react";
import { Stays, Bookings } from "./stays";
import { Hotel, BedDouble, BookOpenCheck } from "lucide-react";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  Navigation,
  House,
  Heart,
  CalendarDays,
  Users,
  LogOut,
  Contact,
  MessageCircle,
  Settings,
  History,
  Monitor,
  UserCheck,
  ArrowUpRight,
  ShieldCheck,
} from "lucide-react";
import { account, db } from "./identity";
import Theme from "./board-theme";
import { places, src } from "./places";
import "./board.css";
import "./workspace.css";
export type Props = {
  searchParams: Promise<{
    section?: string;
    message?: string;
    q?: string;
    status?: string;
    destination?: string;
    arrival?: string;
    departure?: string;
    guests?: string;
    budget?: string;
  }>;
};
const tabs = {
  Intelligence: Sparkles,
  Hotels: Hotel,
  Stays: BedDouble,
  Bookings: BookOpenCheck,
  Verify: ShieldCheck,
  Nearby: Navigation,
  Zones: ShieldCheck,
  Safety: ShieldCheck,
  Help: ShieldCheck,
  Market: Hotel,
  Planner: CalendarDays,
  Disputes: BookOpenCheck,
  Alerts: MessageCircle,
  Vendors: Hotel,
  Complaints: BookOpenCheck,
  Passport: ShieldCheck,
  Overview: House,
  Trips: CalendarDays,
  Saved: Heart,
  Contacts: Contact,
  Support: MessageCircle,
  Account: Settings,
  Travellers: Users,
  Activity: History,
};
type Tab = keyof typeof tabs;
function Form({
  action,
  section,
  id,
  children,
}: {
  action: string;
  section: Tab;
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <form action="/actions" method="post">
      <input type="hidden" name="action" value={action} />
      <input type="hidden" name="section" value={section} />
      <input type="hidden" name="id" value={id || ""} />
      {children}
    </form>
  );
}
const active = `expires>now() AND seen>now()-CASE WHEN u.role='ADMIN' THEN interval '15 minutes' ELSE interval '1 hour' END`;
export async function Board({
  admin,
  searchParams,
}: Props & { admin: boolean }) {
  const user = await account();
  if (user?.role !== (admin ? "ADMIN" : "USER"))
    redirect(admin ? "/admin/login" : "/login");
  const clock = new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: user.zone,
    timeZoneName: "short",
  });
  const date = clock.format;
  const params = await searchParams;
  const links: Tab[] = admin
    ? [
        "Overview",
        "Intelligence",
        "Safety",
        "Help",
        "Alerts",
        "Disputes",
        "Market",
        "Vendors",
        "Complaints",
        "Hotels",
        "Bookings",
        "Travellers",
        "Support",
        "Activity",
        "Account",
      ]
    : [
        "Overview",
        "Intelligence",
        "Safety",
        "Help",
        "Alerts",
        "Disputes",
        "Market",
        "Vendors",
        "Complaints",
        "Passport",
        "Nearby",
        "Zones",
        "Stays",
        "Bookings",
        "Planner",
        "Trips",
        "Saved",
        "Contacts",
        "Support",
        "Account",
      ];
  if (!admin && (user.duty === "VERIFIER" || user.duty === "ISSUER"))
    links.splice(1, 0, "Verify");
  const tab = links.find((t) => t === params.section) || "Overview";
  const home = tab === "Overview";
  const url = (t: Tab) => "?section=" + t;
  const mine = [user.id];
  const owner = admin ? [] : mine;
  const trips = admin
    ? []
    : (
        await db.query(
          `SELECT id,destination,start::text,finish::text,notes,finish<CURRENT_DATE AS past FROM "Trip" WHERE owner=$1 ORDER BY finish<CURRENT_DATE,start`,
          mine,
        )
      ).rows;
  const contacts = admin
    ? []
    : (
        await db.query(
          'SELECT * FROM "Contact" WHERE owner=$1 ORDER BY name',
          mine,
        )
      ).rows;
  const tickets = (
    await db.query(
      `SELECT t.*,u.email FROM "Ticket" t JOIN "User" u ON t.owner=u.id ${admin ? "" : "WHERE owner=$1"} ORDER BY reply IS NOT NULL,created DESC`,
      owner,
    )
  ).rows;
  const events = (
    await db.query(
      `SELECT e.*,u.email FROM "Event" e JOIN "User" u ON e.owner=u.id ${admin ? "" : "WHERE owner=$1"} ORDER BY created DESC LIMIT 100`,
      owner,
    )
  ).rows;
  const travellers = admin
    ? (
        await db.query(
          `SELECT u.id,u.email,u.name,u.duty,u."accessZone",u.status,u."createdAt",count(s.digest)::int AS sessions FROM "User" u LEFT JOIN "Session" s ON s."userId"=u.id AND ${active} WHERE u.role='USER' AND u.status<>'DELETED' GROUP BY u.id ORDER BY u."createdAt" DESC`,
        )
      ).rows
    : [];
  const sessions = (
    await db.query(
      `SELECT handle,seen,expires FROM "Session" s JOIN "User" u ON s."userId"=u.id WHERE u.id=$1 AND ${active} ORDER BY seen DESC`,
      mine,
    )
  ).rows;
  const wallets =
    tab === "Account" && !admin
      ? (
          await db.query(
            'SELECT network,address FROM "Wallet" WHERE owner=$1',
            mine,
          )
        ).rows
      : [];
  const audit =
    tab === "Account" && user.duty === "AUDITOR"
      ? (
          await db.query(
            `SELECT created::date::text AS day,count(*) AS total FROM "Event"
     WHERE created >= CURRENT_DATE-29 AND EXISTS(SELECT 1 FROM "User" WHERE id=$1 AND duty='AUDITOR' AND status='ACTIVE')
     GROUP BY 1 ORDER BY 1 DESC`,
            mine,
          )
        ).rows
      : [];
  const saved = places
    .map((_, i) => i)
    .filter((i) => user.saved.includes(places[i][0]));
  const pending = tickets.filter((t) => !t.reply).length;
  const upcoming = trips.filter((t) => !t.past);
  const destination = places.findIndex(
    (p) => p[0].toLowerCase() === upcoming[0]?.destination.toLowerCase(),
  );
  const bookings = home
    ? (
        await db.query(
          `SELECT count(*)::int AS total FROM "Booking" WHERE ($1 OR owner=$2) AND status IN ('Confirmed','Checked in') AND departure >= CURRENT_DATE`,
          [admin, user.id],
        )
      ).rows[0].total
    : 0;
  const stats: [Tab, string, number][] = admin
    ? [
        ["Travellers", "Total travellers", travellers.length],
        [
          "Travellers",
          "Active accounts",
          travellers.filter((t) => t.status === "ACTIVE").length,
        ],
        [
          "Travellers",
          "Live sessions",
          travellers.reduce((sum, t) => sum + t.sessions, 0),
        ],
        ["Support", "Open requests", pending],
      ]
    : [
        ["Trips", "Current & upcoming trips", upcoming.length],
        ["Saved", "Saved places", saved.length],
        ["Bookings", "Current & upcoming stays", bookings],
        ["Support", "Open requests", pending],
      ];
  const list = travellers.filter(
    (t) =>
      (!params.status || params.status === t.status) &&
      [t.name, t.email].some((v) =>
        v.toLowerCase().includes((params.q || "").toLowerCase()),
      ),
  );
  const display = user.name || user.email.split("@")[0];
  return (
    <div className="board workspace">
      <aside>
        <Link href="/" className="brand">
          <Navigation fill="currentColor" />
          Voyara
        </Link>
        <a
          className="desk-shortcut"
          href={url("Help")}
          aria-label="Local help desk"
          aria-current={tab === "Help" ? "page" : undefined}
        >
          <ShieldCheck aria-hidden="true" size={18} />
          Help
        </a>
        <nav aria-label="Dashboard">
          {links
            .filter((t) => t !== "Help")
            .map((t) => {
              const Icon = tabs[t];
              return (
                <a
                  key={t}
                  aria-current={t === tab ? "page" : undefined}
                  href={url(t)}
                >
                  <Icon />
                  {t}
                </a>
              );
            })}
        </nav>
        <form action="/auth/logout" method="post">
          <button>
            <LogOut />
            Sign out
          </button>
        </form>
      </aside>
      <main id="content" tabIndex={-1}>
        <div className="bar">
          <div>
            <small>{admin ? "ADMIN CONSOLE" : "TRAVELLER"}</small>
            <b>{user.email}</b>
          </div>
          <Theme />
          <a className="avatar" href={url("Account")} aria-label="My account">
            {display[0].toUpperCase()}
          </a>
        </div>
        <div className="workspace-title">
          <h1>{home ? (admin ? "Operations" : "Hello, " + display) : tab}</h1>
          {home && (
            <a className="v-button" href={url(admin ? "Hotels" : "Stays")}>
              {admin ? "Manage hotels" : "Find a stay"}
              <ArrowUpRight />
            </a>
          )}
        </div>
        {params.message && (
          <p className="feedback" role="status">
            {params.message}
          </p>
        )}
        {tab === "Verify" &&
          (user.duty === "VERIFIER" || user.duty === "ISSUER") && (
            <Verify
              accessZone={user.accessZone}
              issuing={user.duty === "ISSUER"}
            />
          )}
        {tab === "Complaints" && <Complaints owner={user.id} admin={admin} />}
        {tab === "Verify" && user.duty === "VERIFIER" && (
          <SolanaPanel kind="Verify" />
        )}
        {tab === "Vendors" && (
          <Vendors
            admin={admin}
            owner={user.id}
            eligible={user.duty === "VENDOR"}
            q={params.q ?? ""}
          />
        )}
        {tab === "Alerts" && <Alerts admin={admin} />}
        {tab === "Market" && (
          <Market owner={user.id} admin={admin} sort={params.q} />
        )}
        {tab === "Planner" && !admin && <Planner owner={user.id} />}
        {tab === "Disputes" && <Disputes owner={user.id} admin={admin} />}
        {tab === "Help" && (
          <Incidents
            admin={admin}
            owner={user.id}
            contacts={contacts}
            operator={user.duty === "OPERATOR"}
          />
        )}
        {tab === "Safety" && <Safety admin={admin} />}
        {tab === "Zones" && !admin && <Zones />}
        {tab === "Nearby" && !admin && <Nearby />}
        {tab === "Passport" && !admin && <Visits owner={user.id} />}
        {tab === "Intelligence" && <Assistant admin={admin} />}
        {(tab === "Stays" || tab === "Hotels") && (
          <Stays admin={admin} params={params} />
        )}
        {tab === "Bookings" && (
          <Bookings admin={admin} owner={user.id} params={params} />
        )}
        {home && (
          <>
            {!admin && (
              <div className="journey">
                <div
                  className="banner"
                  style={
                    destination >= 0
                      ? {
                          backgroundImage:
                            "linear-gradient(90deg,#071529ed,#101d3040),url(" +
                            src(destination) +
                            ")",
                        }
                      : undefined
                  }
                >
                  <small>
                    {upcoming.length ? "NEXT TRIP" : "YOUR NEXT ESCAPE"}
                  </small>
                  <h2>{upcoming[0]?.destination || "Where to next?"}</h2>
                  <p>
                    {upcoming.length
                      ? upcoming[0].start + " – " + upcoming[0].finish
                      : "Choose a place and set your dates."}
                  </p>
                  <a href={url("Trips")}>
                    {upcoming.length ? "View trips" : "Plan a trip"}{" "}
                    <ArrowUpRight />
                  </a>
                </div>

                <section className="safety">
                  <ShieldCheck size={32} />
                  <h2>Travel safety</h2>
                  <p>
                    {contacts.length
                      ? contacts.length +
                        " trusted contact" +
                        (contacts.length === 1 ? "" : "s")
                      : "Add someone you trust before you leave."}
                  </p>
                  <a href={url("Help")}>Open help desk →</a>
                  <a href={url("Contacts")}>
                    {contacts.length ? "Manage contacts" : "Add a contact"} →
                  </a>
                  <Link href="?section=Passport">
                    Digital passport <ArrowUpRight size={16} />
                  </Link>
                </section>
              </div>
            )}
            <div className="metrics">
              {stats.map(([t, title, count]) => {
                const Icon =
                  title === "Live sessions"
                    ? Monitor
                    : title === "Active accounts"
                      ? UserCheck
                      : tabs[t];
                return (
                  <a
                    key={title}
                    href={
                      url(t) +
                      (title === "Active accounts" ? "&status=ACTIVE" : "")
                    }
                  >
                    <Icon />
                    <strong>{count}</strong>
                    {title}
                  </a>
                );
              })}
            </div>
          </>
        )}
        {admin && home && (
          <div className="operations">
            <section className="inventory">
              <BookOpenCheck size={32} />
              <h2>Reservations</h2>
              <strong>{bookings}</strong>
              <p>Current and upcoming stays</p>
              <a href={url("Bookings")}>
                Manage bookings <ArrowUpRight size={18} />
              </a>
            </section>
            <section>
              <h2>Recent travellers</h2>
              {!travellers.length && (
                <p>
                  Registered travellers will appear here after their first
                  sign-in.
                </p>
              )}
              {travellers.slice(0, 4).map((t) => (
                <div key={t.id} className="row">
                  <div>
                    <b>{t.name || t.email.split("@")[0]}</b>
                    <p>{t.email}</p>
                  </div>
                  <small className="state" data-active={t.status === "ACTIVE"}>
                    {t.status}
                  </small>
                  <a
                    href={
                      url("Travellers") + "&q=" + encodeURIComponent(t.email)
                    }
                  >
                    Manage →
                  </a>
                </div>
              ))}
              <a href={url("Travellers")}>All travellers →</a>
            </section>
          </div>
        )}
        <div className={home || tab === "Account" ? "split" : ""}>
          {tab === "Trips" && (
            <section>
              <h2>Plan a trip</h2>
              <Form action="trip" section="Trips">
                <TripFields destination={params.destination} />
              </Form>
            </section>
          )}
          {tab === "Trips" && (
            <section>
              <h2>My trips</h2>
              {!trips.length && <p>No trips planned yet.</p>}
              {trips.map((t) => (
                <details key={t.id}>
                  <summary>
                    {t.destination} · {t.start} – {t.finish}
                    {t.past ? " · Past" : ""}
                  </summary>
                  <Form action="trip" section="Trips" id={t.id}>
                    <TripFields {...t} />
                  </Form>
                  <Form action="deleteTrip" section="Trips" id={t.id}>
                    <button className="danger">Delete trip</button>
                  </Form>
                </details>
              ))}
            </section>
          )}
          {!admin && (home || tab === "Saved") && (
            <section>
              <h2>Saved places</h2>
              {!saved.length && (
                <p>
                  Use the heart on a destination to save it to this account.
                </p>
              )}
              {saved.map((i) => (
                <div className="row" key={i}>
                  <div
                    className="thumb"
                    style={{ backgroundImage: "url(" + src(i) + ")" }}
                  />
                  <div>
                    <b>{places[i][0]}</b>
                    <p>{places[i][1]}</p>
                  </div>
                  <a
                    href={
                      url("Trips") +
                      "&destination=" +
                      encodeURIComponent(places[i][0])
                    }
                  >
                    Plan trip
                  </a>
                  {!home && (
                    <Form action="save" section="Saved">
                      <input type="hidden" name="name" value={places[i][0]} />
                      <button>Remove</button>
                    </Form>
                  )}
                </div>
              ))}
              <Link href="/#places">Explore destinations →</Link>
            </section>
          )}
          {tab === "Contacts" && (
            <section>
              <h2>Trusted contacts</h2>
              <p>
                Private to your account. Saving a contact does not send a
                message.
              </p>
              <Form action="contact" section="Contacts">
                <ContactFields />
              </Form>
              {contacts.map((c) => (
                <details key={c.id}>
                  <summary>
                    {c.name} · {c.phone}
                  </summary>
                  <a href={"tel:" + c.phone}>Call {c.name}</a>
                  <Form action="contact" section="Contacts" id={c.id}>
                    <ContactFields {...c} />
                  </Form>
                  <Form action="deleteContact" section="Contacts" id={c.id}>
                    <button className="danger">Remove contact</button>
                  </Form>
                </details>
              ))}
            </section>
          )}
          {tab === "Travellers" && (
            <section>
              <h2>Traveller accounts</h2>
              <form>
                <input type="hidden" name="section" value="Travellers" />
                <input
                  aria-label="Search accounts"
                  name="q"
                  defaultValue={params.q}
                  placeholder="Name or email"
                />
                <select
                  aria-label="Status"
                  name="status"
                  defaultValue={params.status}
                >
                  <option value="">All statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="SUSPENDED">Suspended</option>
                  <option value="DELETION_REQUESTED">Deletion requested</option>
                </select>
                <button>Filter</button>
              </form>
              {list.length === 0 && <p>No matching accounts.</p>}
              {list.map((t) => (
                <details key={t.id}>
                  <summary>
                    {t.email} · {t.status}
                  </summary>
                  <p>
                    {t.name} · Joined {date(t.createdAt)} · {t.sessions} live
                    sessions
                  </p>
                  {t.status === "ACTIVE" && (
                    <>
                      <Form action="assign" section="Travellers" id={t.id}>
                        <label>
                          Specialist duty
                          <select name="duty" defaultValue={t.duty || "NONE"}>
                            <option value="NONE">No duty</option>
                            {Object.entries(duties).map(([role, scope]) => (
                              <option value={role} key={role}>
                                {role} · {scope}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Access zone
                          <select name="accessZone" defaultValue={t.accessZone}>
                            {accessZones.map((n) => (
                              <option key={n} value={n}>
                                Zone {n}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button>Apply and sign out</button>
                      </Form>
                      <Form action="revoke" section="Travellers" id={t.id}>
                        <button>Revoke sessions</button>
                      </Form>
                    </>
                  )}
                  {t.status === "DELETION_REQUESTED" && (
                    <Form action="erase" section="Travellers" id={t.id}>
                      <label>
                        Verify the request before permanently removing app data.
                        Type ERASE
                        <input
                          name="confirm"
                          required
                          pattern="ERASE"
                          autoComplete="off"
                        />
                      </label>
                      <button className="danger">Erase app data</button>
                    </Form>
                  )}
                  {(t.status === "ACTIVE" || t.status === "SUSPENDED") && (
                    <Form
                      action={t.status === "ACTIVE" ? "suspend" : "activate"}
                      section="Travellers"
                      id={t.id}
                    >
                      <button className={t.status === "ACTIVE" ? "danger" : ""}>
                        {t.status === "ACTIVE"
                          ? "Suspend account"
                          : "Reactivate account"}
                      </button>
                    </Form>
                  )}
                </details>
              ))}
            </section>
          )}
          {(home || tab === "Support") && (
            <section>
              <h2>Support requests</h2>
              {!admin && !home && (
                <Form action="ticket" section="Support">
                  <label>
                    How can we help?
                    <textarea
                      required
                      name="message"
                      maxLength={1200}
                      placeholder="For non-emergency questions only"
                    />
                  </label>
                  <button>Send request</button>
                </Form>
              )}
              {!tickets.length && <p>No support requests yet.</p>}
              {tickets.slice(0, home ? 3 : undefined).map((t) => (
                <div className="entry" key={t.id}>
                  <small>
                    {admin ? t.email + " · " : ""}
                    {date(t.created)} · {t.reply ? "Answered" : "Open"}
                  </small>
                  <p>{t.message}</p>
                  {t.reply ? (
                    <blockquote>{t.reply}</blockquote>
                  ) : (
                    admin &&
                    !home && (
                      <Form action="reply" section="Support" id={t.id}>
                        <textarea
                          aria-label="Reply"
                          name="reply"
                          required
                          maxLength={1200}
                        />
                        <button>Send reply</button>
                      </Form>
                    )
                  )}
                </div>
              ))}
              {home && <a href={url("Support")}>Open support →</a>}
            </section>
          )}
          {tab === "Account" && (
            <>
              <section>
                <h2>My profile</h2>
                <p>{user.email}</p>
                <Form action="profile" section="Account">
                  <label>
                    Display name
                    <input
                      name="name"
                      required
                      maxLength={60}
                      defaultValue={user.name}
                    />
                  </label>
                  <label>
                    Dashboard time zone
                    <select name="zone" defaultValue={user.zone}>
                      {zones.map((zone) => (
                        <option key={zone}>{zone}</option>
                      ))}
                    </select>
                  </label>
                  <button>Save profile</button>
                </Form>
              </section>
              <section>
                <h2>
                  <ShieldCheck /> App sessions
                </h2>
                {sessions.map((s) => (
                  <div className="row" key={s.handle}>
                    <div>
                      <b>
                        {s.handle === user.handle
                          ? "This session"
                          : "Other session"}
                      </b>
                      <p>
                        Last active {date(s.seen)} · Expires {date(s.expires)}
                      </p>
                    </div>
                    {s.handle !== user.handle && (
                      <Form action="endSession" section="Account" id={s.handle}>
                        <button>Sign out session</button>
                      </Form>
                    )}
                  </div>
                ))}
                {sessions.length > 1 && (
                  <Form action="sessions" section="Account">
                    <button>Sign out other sessions</button>
                  </Form>
                )}
              </section>
              {!admin && (
                <>
                  <section className="safety">
                    <ShieldCheck />
                    <h2>Identity &amp; safety</h2>
                    <p>
                      {user.duty
                        ? user.duty + " · " + duties[user.duty]
                        : "Traveller · Personal access"}
                    </p>
                    {user.duty &&
                      user.duty !== "VERIFIER" &&
                      user.duty !== "ISSUER" &&
                      user.duty !== "VENDOR" &&
                      user.duty !== "OFFICER" &&
                      user.duty !== "OPERATOR" &&
                      user.duty !== "AUDITOR" && (
                        <p>
                          Assigned duty only. This service is not yet available.
                        </p>
                      )}
                    <a href={url("Help")}>Open help desk →</a>
                    <a href={url("Contacts")}>Trusted contacts →</a>
                    <Link href="?section=Passport">Digital passport</Link>
                  </section>
                  <Wallets
                    initial={Object.fromEntries(
                      wallets.map((w) => [w.network, w.address]),
                    )}
                  />
                  {user.duty === "AUDITOR" && (
                    <section>
                      <h2>Redacted activity</h2>
                      <p>Platform events by day · Last 30 days, UTC</p>
                      {!audit.length && <p>No recent events.</p>}
                      {audit.map((row) => (
                        <div className="row" key={row.day}>
                          {row.day} · {row.total} events
                        </div>
                      ))}
                    </section>
                  )}
                  <section>
                    <details>
                      <summary>Request account deletion</summary>
                      <p>
                        All app sessions will end immediately. After review,
                        your profile, trips, contacts, support history, bookings
                        and conversations will be erased. Voyara retains a
                        blocked identity reference and an erasure record. Your
                        Keycloak identity is separate. Resolve active bookings
                        first.
                      </p>
                      <Form action="requestDeletion" section="Account">
                        <label>
                          Type DELETE to request review
                          <input
                            name="confirm"
                            required
                            pattern="DELETE"
                            autoComplete="off"
                          />
                        </label>
                        <button className="danger">Request deletion</button>
                      </Form>
                    </details>
                  </section>
                </>
              )}
            </>
          )}
          {((admin && (home || tab === "Activity")) ||
            (!admin && tab === "Account")) && (
            <section className="event-history">
              <h2>Recent activity</h2>
              {!events.length && <p>No administrative updates yet.</p>}
              {events.slice(0, home ? 4 : 100).map((e) => (
                <div className="entry" key={e.id}>
                  <b>{e.action}</b>
                  {admin && (
                    <p>
                      {e.email} · by {e.actor}
                    </p>
                  )}
                  <small>{date(e.created)}</small>
                </div>
              ))}
              {admin && home && <a href={url("Activity")}>View activity →</a>}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
function TripFields({
  destination,
  start,
  finish,
  notes,
}: {
  destination?: string;
  start?: string;
  finish?: string;
  notes?: string;
}) {
  return (
    <>
      <label>
        Destination
        <input
          name="name"
          required
          maxLength={100}
          defaultValue={destination}
        />
      </label>
      <label>
        Start date
        <input type="date" required name="start" defaultValue={start} />
      </label>
      <label>
        End date
        <input type="date" required name="finish" defaultValue={finish} />
      </label>
      <label>
        Notes
        <textarea name="notes" maxLength={1000} defaultValue={notes} />
      </label>
      <button>Save trip</button>
    </>
  );
}
function ContactFields({ name, phone }: { name?: string; phone?: string }) {
  return (
    <>
      <label>
        Name
        <input required name="name" maxLength={60} defaultValue={name} />
      </label>
      <label>
        Phone
        <input required type="tel" name="phone" defaultValue={phone} />
      </label>
      <button>Save contact</button>
    </>
  );
}
