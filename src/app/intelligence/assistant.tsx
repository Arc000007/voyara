"use client";
import { useState, useEffect, useRef } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  Sparkles,
  SlidersHorizontal,
  RotateCcw,
  Compass,
  BedDouble,
  CalendarDays,
} from "lucide-react";
import { places } from "../places";
import { price } from "../dates";
import type { Answer, Chat, Report } from "./types";
import "./assistant.css";
type Status = {
  groq: boolean;
  gemini: boolean;
  chats: { id: string; title: string }[];
  reports: Report[];
  metrics: {
    p95: number;
    mode: string;
    runs: number;
    latency: number;
    hits: string;
    calls: number;
  }[];
};
export default function Assistant({ admin }: { admin: boolean }) {
  const [status, setStatus] = useState<Status>();
  const [provider, choose] = useState("local");
  const [question, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [history, setHistory] = useState<
    { question: string; answer: Answer }[]
  >([]);
  const [active, setActive] = useState<{
    id: string;
    revision: number;
    location: string;
  }>();
  async function manage(action: "open" | "delete" | "evaluate", id = "") {
    if (
      action === "delete" &&
      !confirm("Delete this conversation permanently?")
    )
      return;
    setBusy(true);
    setFailure("");
    try {
      if (action === "evaluate") {
        const res = await fetch("/api/intelligence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        });
        if (!res.ok) throw Error();
        const reports = await res.json();
        setStatus((prev) => prev && { ...prev, reports });
        return;
      }
      let chat: Chat | undefined;
      if (id) {
        const res = await fetch("/api/intelligence?id=" + id, {
          method: action === "delete" ? "DELETE" : "GET",
        });
        if (!res.ok) throw Error();
        if (action === "open") chat = await res.json();
      }
      const last = chat?.turns.at(-1);
      form.current?.reset();
      if (last)
        for (const [name, value] of Object.entries(last.stay)) {
          const field = form.current?.elements.namedItem(name);
          if (field instanceof HTMLInputElement)
            field.value = String(value || "");
        }
      setQ("");
      setHistory(chat?.turns || []);
      setActive(
        chat && {
          id: chat.id,
          revision: chat.revision,
          location: last?.location || "",
        },
      );
    } catch {
      setFailure("Could not complete this action. Refresh and try again.");
    } finally {
      setBusy(false);
    }
  }
  const form = useRef<HTMLFormElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    fetch("/api/intelligence")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setStatus)
      .catch(() => setFailure("Could not reach the knowledge service."));
  }, [history]);
  useEffect(() => {
    if (history.length) end.current?.scrollIntoView({ block: "nearest" });
  }, [history]);
  async function send(text: string) {
    if (!text.trim() || busy) return;
    const data = Object.fromEntries(new FormData(form.current!));
    setBusy(true);
    setFailure("");
    try {
      const res = await fetch("/api/intelligence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          chat: active?.id,
          revision: active?.revision,
          question: text,
          provider,
          guests: Number(data.guests) || 1,
          budget: Number(data.budget) || 0,
        }),
      });
      if (res.status === 401) throw Error("Session expired. Sign in again.");
      const result = await res.json();
      if (!res.ok) throw Error(result.error || "Search failed.");
      if (result.chat)
        setActive({
          id: result.chat,
          revision: result.revision,
          location: result.location,
        });
      setHistory((prev) => [
        ...prev.slice(-11),
        { question: text, answer: result },
      ]);
      setQ("");
    } catch (e) {
      setFailure(e instanceof Error ? e.message : "Please retry.");
    } finally {
      setBusy(false);
    }
  }
  const cards = [
    {
      icon: Compass,
      title: "Explore Kyoto",
      text: "Plan a temple walk in Kyoto",
    },
    { icon: BedDouble, title: "Find a stay", text: "Show hotels in Bali" },
    {
      icon: CalendarDays,
      title: admin ? "Operations" : "My plans",
      text: admin ? "Operations summary" : "Show my trips and bookings",
    },
  ];
  return (
    <div className="intel">
      <section>
        <div className="engine">
          <span>
            <Sparkles /> Voyara
          </span>
          <select
            aria-label="Answer engine"
            value={provider}
            disabled={busy}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="local">Local search</option>
            <option disabled={!status?.groq} value="groq">
              Groq
            </option>
            <option value="gemini" disabled={!status?.gemini}>
              Gemini
            </option>
          </select>
          <button
            aria-label="New conversation"
            disabled={busy}
            onClick={() => {
              setActive(undefined);
              setHistory([]);
              setQ("");
              setFailure("");
              form.current?.reset();
            }}
          >
            <RotateCcw />
          </button>
        </div>
        <div className="threads">
          <select
            aria-label="Conversations"
            disabled={busy}
            value={active?.id || ""}
            onChange={(e) => manage("open", e.target.value)}
          >
            <option value="">New conversation</option>
            {active && !status?.chats.some((c) => c.id === active.id) && (
              <option value={active.id}>Current conversation</option>
            )}
            {status?.chats.map((c) => (
              <option value={c.id} key={c.id}>
                {c.title.slice(0, 70)}
              </option>
            ))}
          </select>
          {active?.location && <small>Remembering {active.location}</small>}
          {active && (
            <button disabled={busy} onClick={() => manage("delete", active.id)}>
              Delete chat
            </button>
          )}
        </div>
        {!history.length && (
          <div className="greeting">
            <div>
              <Sparkles />
            </div>
            <h2>{admin ? "What needs attention?" : "Where shall we go?"}</h2>
            <p>
              {provider === "local"
                ? "Search Voyara’s guides and current inventory."
                : "Ask for a travel plan grounded in Voyara’s guides."}
            </p>
            <div className="suggestions">
              {cards.map(({ icon: Icon, title, text }) => (
                <button key={title} disabled={busy} onClick={() => send(text)}>
                  <Icon />
                  {title}
                  <ArrowUpRight />
                </button>
              ))}
            </div>
          </div>
        )}
        <div aria-live="polite">
          {history.map(({ question, answer }, i) => (
            <div
              className="exchange"
              key={(active?.id || "new") + ":" + i + question}
            >
              <div className="bubble">{question}</div>
              <small>
                {answer.mode} · {answer.tools.join(" · ")} · {answer.ms} ms
              </small>
              <p>{answer.text}</p>
              {!!answer.offers.length && (
                <small>
                  Prices at search time. Check again before booking.
                </small>
              )}
              {answer.offers.map((o, j) => (
                <a className="offer" key={j} href={o.url}>
                  <b>
                    {o.hotel} · {o.room}
                  </b>
                  {price(o.total)} total · Review stay →
                </a>
              ))}
              {answer.draft && (
                <details>
                  <summary>Review trip draft</summary>
                  <form action="/actions" method="post">
                    <input type="hidden" name="section" value="Trips" />
                    <input type="hidden" name="action" value="trip" />
                    <label>
                      Destination
                      <input
                        name="name"
                        defaultValue={answer.draft.name}
                        required
                        maxLength={100}
                      />
                    </label>
                    <label>
                      Start date
                      <input
                        type="date"
                        name="start"
                        required
                        defaultValue={answer.draft.start}
                      />
                    </label>
                    <label>
                      End date
                      <input
                        type="date"
                        name="finish"
                        required
                        defaultValue={answer.draft.finish}
                      />
                    </label>
                    <label>
                      Trip notes
                      <textarea
                        name="notes"
                        defaultValue={answer.text.slice(0, 1000)}
                        maxLength={1000}
                      />
                    </label>
                    <button>Save to my trips</button>
                  </form>
                </details>
              )}
              {answer.action && (
                <a className="offer" href={answer.action.url}>
                  {answer.action.title} →
                </a>
              )}
              {!!answer.sources.length && (
                <details>
                  <summary>Sources ({answer.sources.length})</summary>
                  {answer.sources.map((s, k) => (
                    <div key={s.url + k}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer">
                        [{k + 1}] {s.title} ↗
                      </a>
                      <p>{s.body}</p>
                    </div>
                  ))}
                </details>
              )}
            </div>
          ))}
          {busy && <p role="status">Checking sources…</p>}
          {failure && <p role="alert">{failure}</p>}
          <div ref={end} />
        </div>
        <form
          ref={form}
          onSubmit={(e) => {
            e.preventDefault();
            send(question);
          }}
        >
          <details>
            <summary>
              <SlidersHorizontal /> Stay options
            </summary>
            <div className="filters">
              <label>
                Destination
                <select name="destination">
                  <option value="">From question</option>
                  {places.map(([name]) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </label>
              <label>
                Arrival
                <input type="date" name="arrival" />
              </label>
              <label>
                Departure
                <input type="date" name="departure" />
              </label>
              <label>
                Guests
                <input
                  type="number"
                  min={1}
                  max={20}
                  defaultValue={1}
                  name="guests"
                />
              </label>
              <label>
                Total budget (₹)
                <input type="number" name="budget" min="1" placeholder="Any" />
              </label>
            </div>
          </details>
          <div className="compose">
            <textarea
              aria-label="Question"
              maxLength={520}
              rows={2}
              value={question}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  form.current?.requestSubmit();
                }
              }}
              placeholder="Ask about a destination or find a room…"
            />
            <button
              aria-label="Send question"
              disabled={!question.trim() || busy}
            >
              <ArrowUp />
            </button>
          </div>
        </form>
        <small>
          {provider === "local"
            ? "Local search · No model calls. Select a configured provider for AI answers."
            : "Only enter public travel questions. Your message and guide excerpts may go to " +
              (provider === "groq" ? "Groq and Gemini" : "Gemini") +
              ". Do not enter personal data."}{" "}
          Set dates, guests and budget in Stay options. Chats keep 12 travel
          exchanges and expire after 30 inactive days. Personal trip and
          operations lookups are excluded. Hosted answers can use up to three
          previous exchanges with the same provider.
        </small>
      </section>
      {admin && (
        <section>
          <h2>AI evaluation</h2>
          <button disabled={busy} onClick={() => manage("evaluate")}>
            Run local checks
          </button>
          {status?.reports.map((r) => (
            <details key={r.created}>
              <summary>
                {r.suite} · {r.results.filter((t) => t.pass).length}/
                {r.results.length} passed ·{" "}
                {new Date(r.created).toLocaleString()}
              </summary>
              {r.results.map((t) => (
                <p key={t.name}>
                  {t.pass ? "Pass" : "Fail"} · {t.name} · {t.ms} ms
                </p>
              ))}
            </details>
          ))}
          <h2>Last seven days</h2>
          {status?.metrics.length ? (
            status.metrics.map((m) => (
              <div className="entry" key={m.mode}>
                <b>{m.mode}</b>
                <p>
                  {m.runs} searches · {m.calls} model steps · {m.latency} ms
                  average · {m.p95} ms p95 · {m.hits} sources per search
                </p>
              </div>
            ))
          ) : (
            <p>No searches recorded.</p>
          )}
        </section>
      )}
    </div>
  );
}
