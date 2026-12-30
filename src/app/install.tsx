"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export default function Install() {
  const pathname = usePathname();
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .catch(() => {
          // Private browsing can block registration. Keep the online app usable.
        });
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return (
    <>
      {pathname !== "/" && (
        <button
          className="v-skip"
          type="button"
          onClick={() => {
            const main = document.querySelector("main");
            if (main) {
              main.tabIndex = -1;
              main.focus();
              main.scrollIntoView({ behavior: "instant" });
            }
          }}
        >
          Skip to content
        </button>
      )}
      {offline && (
        <div role="status" className="install-notice">
          Offline · Live status unavailable. Reconnect and check before
          submitting again.
        </div>
      )}
    </>
  );
}
