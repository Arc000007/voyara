"use client";
import { useEffect, useRef, useState } from "react";
type Pair = { sourceLanguage: string; targetLanguage: string };
type Session = {
  translate: (s: string) => Promise<string>;
  destroy: () => void;
};
type Engine = {
  availability: (p: Pair) => Promise<string>;
  create: (p: Pair) => Promise<Session>;
};
export default function LocalTranslation({
  source,
  target,
  text,
}: {
  source: string;
  target: string;
  text: string;
}) {
  const [result, set] = useState(""),
    [busy, wait] = useState(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  async function run() {
    wait(true);
    const settings = {
      sourceLanguage: source.split("-")[0],
      targetLanguage: target.split("-")[0],
    };
    const engine = (window as Window & { Translator?: Engine }).Translator;
    let session: Session | undefined;
    try {
      if (!engine || (await engine.availability(settings)) !== "available")
        throw Error();
      if (!active.current) return;
      session = await engine.create(settings);
      if (!active.current) return;
      const output = await session.translate(text);
      if (active.current) set(output);
    } catch {
      if (active.current)
        set(
          "This language pair is unavailable offline. Choose a listed phrase.",
        );
    } finally {
      session?.destroy();
      if (active.current) wait(false);
    }
  }
  return (
    <div>
      <button type="button" disabled={busy} onClick={run}>
        Translate on device
      </button>
      <p>
        Uses an installed browser language pack. Check important wording with a
        speaker.
      </p>
      <p role="status" dir="auto">
        {result}
      </p>
    </div>
  );
}
