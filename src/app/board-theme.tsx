"use client";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
export default function Theme() {
  const [dark, set] = useState(false);
  useEffect(() => {
    const f = requestAnimationFrame(() =>
      set(localStorage.getItem("voyara-theme") === "dark"),
    );
    return () => cancelAnimationFrame(f);
  }, []);
  return (
    <button
      className={dark ? "night" : "day"}
      aria-label={dark ? "Light mode" : "Dark mode"}
      onClick={() => {
        set(!dark);
        localStorage.setItem("voyara-theme", dark ? "light" : "dark");
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
