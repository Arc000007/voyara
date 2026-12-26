"use client";
import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
const key = "voyara-theme";
function update(event: StorageEvent) {
  if (event.key === key || event.key === null)
    document.documentElement.dataset.theme =
      event.newValue === "dark" ? "dark" : "light";
}
function subscribe(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  window.addEventListener("storage", update);
  return () => {
    observer.disconnect();
    window.removeEventListener("storage", update);
  };
}
const current = () => document.documentElement.dataset.theme === "dark";
export default function Theme() {
  const dark = useSyncExternalStore(subscribe, current, () => false);
  return (
    <button
      type="button"
      className="v-icon theme"
      aria-label={dark ? "Light mode" : "Dark mode"}
      onClick={() => {
        const next = current() ? "light" : "dark";
        document.documentElement.dataset.theme = next;
        try {
          localStorage.setItem(key, next);
        } catch {
          /* Appearance still works in this tab. */
        }
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
