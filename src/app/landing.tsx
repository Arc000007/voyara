"use client";
import "./welcome.css";
import Passport, { Threads } from "./passport";
import { Highlights, Intelligence, Privacy } from "./highlights";
import Theme from "./board-theme";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  Navigation,
  Search,
  X,
  Menu,
} from "lucide-react";

import { places, slides, src } from "./places";
export default function Landing({
  role,
  initial,
}: {
  role: string;
  initial: string[];
}) {
  const [slide, setSlide] = useState(0);
  const [saved, setSaved] = useState<string[]>(initial);
  const [onlySaved, filter] = useState(false);
  const [category, choose] = useState("");
  const [query, search] = useState("");
  const [detail, select] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [temporary, warn] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        if (role === "USER") return;
        const names = JSON.parse(localStorage.getItem("voyara-saved") || "[]");
        if (Array.isArray(names)) setSaved(names);
      } catch {
        warn(true);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [role]);
  function store(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      warn(true);
    }
  }
  async function save(i: number) {
    const name = places[i][0];
    const next = saved.includes(name)
      ? saved.filter((n) => n !== name)
      : [...saved, name];
    if (role === "USER") {
      try {
        const response = await fetch("/actions", {
          method: "POST",
          body: new URLSearchParams({
            action: "save",
            name,
            add: String(next.includes(name)),
          }),
        });
        if (!response.ok || response.redirected) throw Error();
        setSaved(await response.json());
      } catch {
        warn(true);
      }
      return;
    }
    setSaved(next);
    store("voyara-saved", JSON.stringify(next));
  }
  function browse(favourites = false) {
    filter(favourites);
    choose("");
    search("");
  }
  function open(i: number) {
    select(i);
    dialog.current?.showModal();
  }
  const [topic, setTopic] = useState<string | null>(null);
  const [menu, toggle] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const home =
    role === "ADMIN" ? "/admin/dashboard" : role ? "/dashboard" : "/login";
  const current = slides[slide];
  const results = [1, 2, 3, 4, 0].filter(
    (i) =>
      (!category || places[i][3] === category) &&
      (!onlySaved || saved.includes(places[i][0])) &&
      [0, 1, 3].some((k) =>
        places[i][k].toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  return (
    <div className="site" id="top">
      <a href="#content" className="v-skip">
        Skip to content
      </a>
      <header
        className="topbar"
        onKeyDown={(e) => {
          if (e.key === "Escape" && menu) {
            toggle(false);
            menuButton.current?.focus();
          }
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
        }}
      >
        <div className="v-stack bar-row">
          <a className="brand" href="#top" onClick={() => toggle(false)}>
            <Navigation fill="currentColor" />
            Voyara
          </a>
          <nav
            id="navigation"
            className={menu ? "expanded" : ""}
            aria-label="Main"
            onClick={() => toggle(false)}
          >
            <a href="#top">Overview</a>
            <button aria-haspopup="dialog" onClick={() => setTopic("passport")}>
              Digital ID
            </button>
            <button aria-haspopup="dialog" onClick={() => setTopic("safety")}>
              Safety
            </button>
            <a href="#places" onClick={() => browse()}>
              Explore
            </a>
            <a href="#intelligence">Intelligence</a>
            <a href="#places" onClick={() => browse(true)}>
              Saved{saved.length ? " (" + saved.length + ")" : ""}
            </a>
          </nav>
          <div className="actions">
            <button
              className="v-icon quick-search"
              aria-label="Search destinations"
              onClick={() => {
                browse();
                input.current?.focus({ preventScroll: true });
                document.getElementById("places")?.scrollIntoView();
              }}
            >
              <Search />
            </button>
            <Theme />
            <a className="signin" href={home}>
              {role ? "Dashboard" : "Sign in"}
            </a>
            <button
              className="v-icon menu-button"
              aria-label={menu ? "Close menu" : "Open menu"}
              ref={menuButton}
              aria-expanded={menu}
              aria-controls="navigation"
              onClick={() => {
                toggle(!menu);
                if (!menu)
                  requestAnimationFrame(() =>
                    document
                      .querySelector<HTMLAnchorElement>("#navigation a")
                      ?.focus(),
                  );
              }}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main id="content" tabIndex={-1}>
        <section className="showcase">
          <Threads />
          <div className="v-stack hero-grid">
            <div className="pitch">
              <h1>
                Travel freely.
                <br />
                <span>Stay protected.</span>
              </h1>
              <p>
                Plan your trip, keep trusted contacts close and preview a
                digital passport backed by blockchain.
              </p>
              <div className="ctas">
                <a className="v-button" href={home}>
                  {role ? "Open dashboard" : "Get started"} <ArrowRight />
                </a>
                <a className="text-link" href="#overview">
                  Explore Voyara <ChevronRight />
                </a>
              </div>
            </div>
            <Passport />
          </div>
        </section>
        <Highlights role={role} topic={topic} setTopic={setTopic} />
        <Intelligence role={role} home={home} />
        <div className="v-stack discovery">
          <section className="hero" aria-label="Featured destinations">
            {slides.map((i, n) => (
              <Image
                key={i}
                src={src(i)}
                alt=""
                fill
                unoptimized
                loading={n === 0 ? "eager" : "lazy"}
                className={slide === n ? "active" : ""}
              />
            ))}
            <div className="intro">
              <h2>Find your next stop.</h2>
              <a className="primary" href="#places" onClick={() => browse()}>
                Explore destinations <ArrowRight />
              </a>
            </div>{" "}
            <div className="caption">
              <button onClick={() => open(current)} aria-live="polite">
                <MapPin />
                {places[current][0]}, {places[current][1]} <ArrowUpRight />
              </button>
              <div className="carousel">
                <span>0{slide + 1}　/　03</span>
                <button
                  aria-label="Previous destination"
                  onClick={() => setSlide((slide + 2) % 3)}
                >
                  <ChevronLeft />
                </button>
                <button
                  aria-label="Next destination"
                  onClick={() => setSlide((slide + 1) % 3)}
                >
                  <ChevronRight />
                </button>
              </div>
            </div>
          </section>
          <section id="places">
            <div className="heading">
              <h2>{onlySaved ? "Saved places" : "Explore destinations"}</h2>
              <label>
                <Search />
                <input
                  ref={input}
                  type="search"
                  placeholder="Search places"
                  aria-label="Find a place"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
            </div>
            {temporary && (
              <p>
                {role
                  ? "Could not save. Refresh and try again."
                  : "Preferences are available for this visit only."}
              </p>
            )}
            <div className="categories">
              {["", ...new Set(places.map((p) => p[3]))].map((c) => (
                <button
                  key={c}
                  aria-pressed={category === c}
                  onClick={() => choose(c)}
                >
                  {c || "All"}
                </button>
              ))}
            </div>
            <div className="cards">
              {results.map((i) => (
                <article key={i}>
                  <button className="place" onClick={() => open(i)}>
                    <span>
                      <Image
                        src={src(i)}
                        fill
                        sizes="(max-width:740px) 90vw, 25vw"
                        unoptimized
                        alt=""
                      />
                    </span>
                    <b>{places[i][0]}</b>
                    <small>
                      {places[i][1]} · {places[i][3]}
                    </small>
                  </button>
                  <button
                    className="heart"
                    aria-label={"Save " + places[i][0]}
                    aria-pressed={saved.includes(places[i][0])}
                    onClick={() => save(i)}
                  >
                    <Heart
                      fill={
                        saved.includes(places[i][0]) ? "currentColor" : "none"
                      }
                    />
                  </button>
                </article>
              ))}
            </div>
            {!results.length && (
              <p>
                {query
                  ? "No matches found."
                  : "Tap the heart on a destination to save it here."}{" "}
                <button className="reset" onClick={() => browse()}>
                  Show all destinations
                </button>
              </p>
            )}
          </section>
        </div>
        <Privacy />
        <section
          className="public-guide v-stack"
          aria-label="Voyara information"
        >
          <div id="about">
            <h2>About Voyara</h2>
            <p>
              Plan a stay, organise your itinerary and keep travel contacts
              together. This local edition uses practice credentials and
              simulated payments.
            </p>
            <a href="/discover">
              Discover stays <ArrowUpRight aria-hidden="true" size={16} />
            </a>
          </div>
          <div id="contact">
            <h2>Contact support</h2>
            <p>
              {role === "ADMIN"
                ? "Review traveller questions in your support queue."
                : "Use Support in your dashboard to ask about an account or booking."}{" "}
              Support requests do not contact emergency services.
            </p>
            <a href={role ? home + "?section=Support" : "/login"}>
              {role ? "Open support" : "Sign in for support"}{" "}
              <ArrowUpRight aria-hidden="true" size={16} />
            </a>
          </div>
        </section>
      </main>
      <footer className="v-stack">
        <span>Voyara · © Archit Bagad</span>
        <a href="#about">About</a>
        <a href="#contact">Contact</a>
        <a href="/admin/login">Administrator sign in</a>
        <a href="#top">Back to top ↑</a>
      </footer>
      <dialog ref={dialog} aria-labelledby="title">
        <button
          className="close"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <Image src={src(detail)} width={640} height={320} alt="" unoptimized />
        <div>
          <small>
            {places[detail][1]} · {places[detail][3]}
          </small>
          <h2 id="title">{places[detail][0]}</h2>
          <p>{places[detail][4]}</p>
          <a
            className="stay-link"
            href={
              role === "USER"
                ? "/dashboard?section=Stays&destination=" +
                  encodeURIComponent(places[detail][0])
                : "/discover?destination=" +
                  encodeURIComponent(places[detail][0])
            }
          >
            Explore stays in {places[detail][0]} →
          </a>
          <button className="primary" onClick={() => save(detail)}>
            <Heart />
            {saved.includes(places[detail][0])
              ? "Remove from saved"
              : "Save destination"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
