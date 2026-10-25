"use client";

import { useEffect } from "react";
import { isStaleBuildError, reloadOnce } from "@/lib/stale-build";

/**
 * Last-resort screen when even the root layout fails. It replaces the whole document, so it carries its own
 * minimal styles instead of relying on the site's stylesheet.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    if (!(isStaleBuildError(error) && reloadOnce())) console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", background: "#0b1220", color: "#fff", fontFamily: "system-ui, sans-serif", textAlign: "center", padding: 16 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 800, margin: 0 }}>Something went wrong</h1>
          <p style={{ opacity: 0.7, marginTop: 8 }}>It was probably a temporary hiccup.</p>
          <button
            type="button"
            onClick={() => (isStaleBuildError(error) ? window.location.reload() : reset())}
            style={{ marginTop: 20, padding: "12px 22px", borderRadius: 999, border: 0, background: "#2563eb", color: "#fff", fontWeight: 700, fontSize: 15, cursor: "pointer" }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
