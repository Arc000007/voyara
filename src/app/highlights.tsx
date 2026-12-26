import {
  Fingerprint,
  ShieldPlus,
  Blocks,
  ArrowUpRight,
  X,
  ArrowRight,
  Sparkles,
  LockKeyhole,
} from "lucide-react";
import { useRef, useEffect } from "react";
const features = [
  {
    id: "passport",
    title: "Digital passport",
    summary: "Preview a time-limited travel ID designed for QR verification.",
    icon: Fingerprint,
    info: "The planned digital passport pairs a private identity record with a blockchain reference. An authorized verifier will be able to check validity and expiry without reading your entire profile.",
    note: "Preview only. Voyara does not issue credentials or replace a government passport.",
  },
  {
    id: "safety",
    title: "Tourist safety",
    summary: "Keep trusted contacts together for every trip.",
    icon: ShieldPlus,
    info: "Save and update trusted contacts in your traveller dashboard. The planned Safety Center will add opt-in location sharing, local advisories and an incident timeline.",
    note: "Voyara does not monitor your location, send SOS alerts or contact emergency services. In an emergency, contact local emergency services directly.",
  },
  {
    id: "escrow",
    title: "Blockchain escrow",
    summary: "Explore how smart contracts could hold a deposit until check‑in.",
    icon: Blocks,
    info: "The planned escrow flow holds a deposit until an agreed check-in condition is met. A dispute pauses settlement for review. The first version will use local test assets.",
    note: "Current bookings use Voyara’s own inventory. They do not transfer funds or provide escrow protection.",
  },
];
export function Highlights({
  role,
  topic,
  setTopic,
}: {
  role: string;
  topic: string | null;
  setTopic: (id: string | null) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const item = features.find((f) => f.id === topic);
  useEffect(() => {
    if (item) dialog.current?.showModal();
  }, [item]);
  return (
    <section
      className="v-stack feature-grid"
      id="overview"
      aria-label="Identity, safety and escrow"
    >
      {features.map(({ id, title, summary, icon: Icon }) => (
        <button
          key={id}
          id={id}
          className={"feature v-panel " + id}
          onClick={() => {
            setTopic(id);
          }}
          aria-haspopup="dialog"
        >
          <span className="feature-top">
            <Icon />
            <ArrowUpRight className="out" />
          </span>
          <strong>{title}</strong>
          <span>{summary}</span>
        </button>
      ))}
      {item && (
        <dialog
          onClose={() => setTopic(null)}
          ref={dialog}
          aria-labelledby="info-title"
          className="info"
        >
          <button
            className="close"
            aria-label="Close details"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
          <div>
            <item.icon />
            <h2 id="info-title">{item.title}</h2>
            <p>{item.info}</p>
            <p>{item.note}</p>
            {topic === "safety" && role !== "ADMIN" && (
              <a
                className="v-button"
                href={role ? "/dashboard?section=Contacts" : "/login"}
              >
                {role ? "Manage contacts" : "Sign in to add contacts"}{" "}
                <ArrowRight />
              </a>
            )}
            {topic === "escrow" && (
              <a className="v-button" href="/discover">
                Browse stays <ArrowRight />
              </a>
            )}
          </div>
        </dialog>
      )}
    </section>
  );
}
export function Intelligence({ home, role }: { home: string; role: string }) {
  return (
    <section className="v-stack insight v-panel" id="intelligence">
      <div>
        <Sparkles />
        <h2>Voyara Intelligence</h2>
        <p>
          Compare stays, explore destination guides and draft a trip from one
          conversation.
        </p>
        <a
          className="text-link"
          href={role ? home + "?section=Intelligence" : "/login"}
        >
          {role ? "Open Intelligence" : "Sign in to plan"} <ArrowRight />
        </a>
      </div>
      <div className="example">
        <small>Example conversation</small>
        <p>Where can I walk in Kyoto?</p>
        <p>
          Start on the stone lanes of Higashiyama. Look for Yasaka Pagoda before
          stopping for matcha.
        </p>
      </div>
    </section>
  );
}
export function Privacy() {
  return (
    <section className="v-stack privacy">
      <LockKeyhole />
      <h2>Privacy on your terms.</h2>
      <p>
        Search guides locally by default. You decide whether to use a hosted
        assistant for public travel questions. Keep identity documents, contact
        details and wallet information out of chat.
      </p>
    </section>
  );
}
