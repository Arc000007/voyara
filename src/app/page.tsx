"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  Moon,
  Navigation,
  Search,
  Sun,
  X,
} from "lucide-react";

const places = [
  [
    "Dolomites",
    "Italy",
    "1470770841072-f978cf4d019e",
    "Mountain lakes",
    "Take the lakeside path at Lago di Braies, where spruce forests meet the pale rock faces of the Dolomites. Leave time for a slow afternoon in the Puster Valley.",
  ],
  [
    "Kyoto",
    "Japan",
    "1493976040374-85c8e12f0c0e",
    "Temple walks",
    "Start on the stone lanes of Higashiyama and walk past Yasaka Pagoda. Stop for matcha before following the canal north toward the Philosopher’s Path.",
  ],
  [
    "Manarola",
    "Italy",
    "1516483638261-f4dbaf036963",
    "Coastal villages",
    "Walk from the village station down to the harbour, then climb the headland path for a view back over the painted houses. Watch the evening light move across the cliffs.",
  ],
  [
    "Bali",
    "Indonesia",
    "1537996194471-e657df975ab4",
    "Island retreats",
    "Spend a morning on the shores of Lake Beratan near the water temple. Explore the highland gardens in Bedugul and pause for lunch overlooking the hills.",
  ],
  [
    "Paris",
    "France",
    "1502602898657-3e91760cbb34",
    "City breaks",
    "Walk along the Seine from the Musée d’Orsay to Pont Alexandre III. Continue west to the Eiffel Tower, then cross to the gardens of the Trocadéro.",
  ],
];
const slides = [0, 1, 4];
const src = (i: number) => "/travel/" + places[i][2] + ".jpg";
export default function Landing() {
  const [dark, setDark] = useState(false);
  const [slide, setSlide] = useState(0);
  const [saved, setSaved] = useState<string[]>([]);
  const [onlySaved, filter] = useState(false);
  const [query, search] = useState("");
  const [detail, select] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [temporary, warn] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        setDark(localStorage.getItem("voyara-theme") === "dark");
        const names = JSON.parse(localStorage.getItem("voyara-saved") || "[]");
        if (Array.isArray(names)) setSaved(names);
      } catch {
        warn(true);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  function store(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      warn(true);
    }
  }
  function save(i: number) {
    const name = places[i][0];
    const next = saved.includes(name)
      ? saved.filter((n) => n !== name)
      : [...saved, name];
    setSaved(next);
    store("voyara-saved", JSON.stringify(next));
  }
  function browse(favourites = false) {
    filter(favourites);
    search("");
  }
  function open(i: number) {
    select(i);
    dialog.current?.showModal();
  }
  const current = slides[slide];
  const results = [1, 2, 3, 4, 0].filter(
    (i) =>
      (!onlySaved || saved.includes(places[i][0])) &&
      [0, 1, 3].some((k) =>
        places[i][k].toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  return (
    <div className={dark ? "site dark" : "site"} id="top">
      <header>
        <a className="brand" href="#top">
          <Navigation fill="currentColor" />
          Voyara
        </a>
        <nav>
          <a href="#top" onClick={() => browse()}>
            Discover
          </a>
          <a href="#places" onClick={() => browse()}>
            Destinations
          </a>
          <a href="#places" onClick={() => browse(true)}>
            Saved{saved.length ? " (" + saved.length + ")" : ""}
          </a>
        </nav>
        <div className="actions">
          <a className="signin" href="/login">
            Sign in
          </a>
          <button
            aria-label="Search destinations"
            onClick={() => {
              browse();
              input.current?.focus({ preventScroll: true });
              document.getElementById("places")?.scrollIntoView();
            }}
          >
            <Search />
          </button>
          <button
            className="theme"
            aria-label={dark ? "Light mode" : "Dark mode"}
            onClick={() => {
              setDark(!dark);
              store("voyara-theme", dark ? "light" : "dark");
            }}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
        </div>
      </header>
      <main>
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
            <h1>
              Where to
              <br />
              next?
            </h1>
            <p>
              Find your next escape, from quiet mountain
              <br className="wide" /> lakes to cities that stay up late.
            </p>
            <a className="primary" href="#places" onClick={() => browse()}>
              Explore destinations <ArrowRight />
            </a>
          </div>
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
          {temporary && <p>Preferences are available for this visit only.</p>}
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
      </main>
      <footer>
        Voyara <a href="#top">Back to top ↑</a>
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
