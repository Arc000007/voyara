"use client";
import { useState, useRef, useEffect } from "react";
const phrases = [
  [
    "Where is the station?",
    "स्टेशन कहाँ है?",
    "Où est la gare ?",
    "駅はどこですか？",
  ],
  ["I need help.", "मुझे मदद चाहिए।", "J’ai besoin d’aide.", "助けてください。"],
  [
    "Please call my hotel.",
    "कृपया मेरे होटल में फ़ोन करें।",
    "Veuillez appeler mon hôtel.",
    "ホテルに電話してください。",
  ],
  [
    "I lost my bag.",
    "मेरा बैग खो गया है।",
    "J’ai perdu mon sac.",
    "かばんをなくしました。",
  ],
  ["Thank you.", "धन्यवाद।", "Merci.", "ありがとうございます。"],
];
const languages = ["English", "हिन्दी", "Français", "日本語"];
const codes = ["en-US", "hi-IN", "fr-FR", "ja-JP"];
type LocalRecognizer = {
  processLocally: boolean;
  lang: string;
  start(): void;
  abort(): void;
  onresult: (e: { results: { transcript: string }[][] }) => void;
  onerror: () => void;
  onend: () => void;
};
function normalize(s: string) {
  return s.toLowerCase().replace(/[\p{P}\s]/gu, "");
}
export function Assistant() {
  const [from, F] = useState(0),
    [to, T] = useState(1),
    [text, S] = useState(""),
    [consent, C] = useState(false),
    [active, A] = useState(false),
    [message, M] = useState("");
  const session = useRef<LocalRecognizer | null>(null);
  const translation = phrases.find(
    (row) => normalize(row[from]) === normalize(text),
  )?.[to];
  const fallback = "Local dictation unavailable. Type or choose a phrase.";
  function stop() {
    const r = session.current;
    session.current = null;
    r?.abort();
    A(false);
    C(false);
  }
  useEffect(
    () => () => {
      const r = session.current;
      session.current = null;
      r?.abort();
    },
    [],
  );
  function speak() {
    if (!consent || session.current) return;
    try {
      const Recognizer = (
        window as Window & { SpeechRecognition?: new () => LocalRecognizer }
      ).SpeechRecognition;
      if (!Recognizer) throw Error();
      const r = new Recognizer();
      if (!("processLocally" in r)) throw Error();
      r.processLocally = true;
      if (!r.processLocally) throw Error();
      r.lang = codes[from];
      r.onresult = (e) => {
        if (session.current === r) S(e.results[0][0].transcript.slice(0, 500));
      };
      r.onerror = () => {
        if (session.current === r) {
          M(fallback);
          stop();
        }
      };
      r.onend = () => {
        if (session.current === r) {
          session.current = null;
          A(false);
          C(false);
        }
      };
      session.current = r;
      M("");
      A(true);
      r.start();
    } catch {
      stop();
      M(fallback);
    }
  }
  return (
    <article>
      <h2>Travel phrasebook</h2>
      <p>
        Choose a phrase or dictate one using a supported on-device language
        pack. This panel keeps the transcript in memory until you clear it or
        leave. No recordings are saved.
      </p>
      <div className="plan-row">
        <label>
          Speak or type in
          <select
            disabled={active}
            value={from}
            onChange={(e) => {
              F(+e.target.value);
              S("");
              C(false);
            }}
          >
            {languages.map((l, i) => (
              <option key={l} value={i}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label>
          Translate into
          <select value={to} onChange={(e) => T(+e.target.value)}>
            {languages.map((l, i) => (
              <option key={l} value={i}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Phrase
        <select
          disabled={active}
          value={text}
          onChange={(e) => S(e.target.value)}
        >
          <option value="">Choose a phrase</option>
          {phrases.map((row) => (
            <option key={row[0]}>{row[from]}</option>
          ))}
        </select>
      </label>
      <label>
        Transcript
        <textarea
          maxLength={500}
          disabled={active}
          value={text}
          onChange={(e) => S(e.target.value)}
        />
      </label>
      <p role="status">
        {text &&
          (translation ?? "Phrase unavailable. Choose a listed expression.")}
      </p>
      <label className="plan-consent">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => (e.target.checked ? C(true) : stop())}
        />
        Allow one on-device microphone session
      </label>
      <button disabled={!consent && !active} onClick={active ? stop : speak}>
        {active ? "Stop microphone" : "Start microphone"}
      </button>{" "}
      <button
        onClick={() => {
          stop();
          S("");
          M("");
        }}
      >
        Clear transcript
      </button>
      <p role="status">{active ? "Listening on device…" : message}</p>
    </article>
  );
}
