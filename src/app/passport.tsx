"use client";
import { Navigation, ShieldCheck } from "lucide-react";
import type { PointerEvent } from "react";

export function Threads() {
  return (
    <svg
      className="threads-art"
      aria-hidden="true"
      viewBox="0 0 1440 600"
      fill="none"
      preserveAspectRatio="none"
    >
      {Array.from({ length: 40 }, (_, i) => (
        <path
          key={i}
          d={`M-5 ${484 + i * 3} C 300 ${560 + i * 3} 545 ${690 - i * 6} 805 ${422 + i * 2} S 1240 ${100 + i * 10} 1450 ${298 - i * 4}`}
        />
      ))}
    </svg>
  );
}

function tilt({
  currentTarget: el,
  clientX,
  clientY,
  pointerType,
}: PointerEvent<HTMLDivElement>) {
  if (
    pointerType !== "mouse" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  const box = el.getBoundingClientRect();
  el.style.setProperty(
    "--turn",
    ((clientX - box.left) / box.width - 0.5) * 13 + "deg",
  );
  el.style.setProperty(
    "--pitch",
    (0.5 - (clientY - box.top) / box.height) * 13 + "deg",
  );
}

export default function Passport() {
  return (
    <div
      aria-hidden="true"
      className="passport-stage"
      onPointerMove={tilt}
      onPointerLeave={({ currentTarget }) => {
        currentTarget.style.removeProperty("--turn");
        currentTarget.style.removeProperty("--pitch");
      }}
    >
      <div className="presentation">
        <div className="book">
          <div className="cover">
            <div className="foil">
              <Navigation fill="currentColor" />
              Voyara
            </div>
            <div className="passport-word">PASSPORT</div>
            <div className="seal">
              <svg
                viewBox="-110 -110 220 220"
                fill="none"
                stroke="currentColor"
              >
                <circle r="97" />
                <circle r="93" strokeDasharray="1 3" strokeWidth="3" />
                <g transform="rotate(-22)" strokeWidth="1.25">
                  <circle r="86" />
                  {[28, 53, 72].map((r) => (
                    <ellipse rx={r} ry="86" key={r} />
                  ))}
                  <path d="M0 -86V86M-86 0H86M-81 -29Q0 -12 81 -29M-81 29Q0 12 81 29M-65 -56Q0 -35 65 -56M-65 56Q0 35 65 56M-43 -74Q0 -60 43 -74M-43 74Q0 60 43 74" />
                </g>
                <path
                  d="M-80 35Q-34 -26 52 -44"
                  strokeWidth="3"
                  strokeDasharray="5 5"
                />
                <path
                  fill="currentColor"
                  d="M67 -52 34 -55 15 -76 7 -75 18 -54 1 -52 -6 -60 -11 -60 -7 -47 -11 -36 -6 -36 1 -43 18 -42 7 -20 15 -21 34 -42 67 -45 Q77 -48 67 -52"
                  transform="rotate(-14 42 -47)"
                />
              </svg>
            </div>
            <svg
              className="bio"
              viewBox="0 0 54 34"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
            >
              <rect x="2" y="2" width="50" height="30" rx="3" />
              <circle cx="27" cy="17" r="8" />
              <path d="M2 17H19M35 17H52" />
            </svg>
          </div>
        </div>
        <div className="glass-id">
          <div className="id-map" />
          <div className="id-title">
            <Navigation fill="currentColor" />
            Voyara <span>TRAVEL ID</span>
          </div>
          <svg
            className="chip"
            viewBox="0 0 60 46"
            stroke="#716f7a"
            fill="none"
          >
            <rect x="1" y="1" width="58" height="44" rx="9" />
            <path d="M1 13H19L26 6H34L41 13H59M1 33H19L26 40H34L41 33H59M19 13V33M41 13V33M1 23H19M41 23H59M30 0V6M30 40V46" />
          </svg>
          <div className="id-code">SAMPLE · VY 001</div>
          <div className="id-stripes" />
        </div>
        <div className="shield">
          <ShieldCheck strokeWidth={1.65} />
        </div>
      </div>
    </div>
  );
}
