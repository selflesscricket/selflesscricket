import type { ReactNode } from "react";

/**
 * Renders page text stored in settings ("## " heading, "- " bullet, blank line = new paragraph).
 * Plain text in, React elements out: no HTML from the database is injected.
 */
export function PlainText({ text }: { text: string }) {
  const blocks: ReactNode[] = text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block, i) => {
      if (block.startsWith("## ")) return <h2 key={i}>{block.slice(3)}</h2>;
      const lines = block.split("\n");
      if (lines.every((l) => l.trim().startsWith("- "))) {
        return (
          <ul key={i}>
            {lines.map((l, j) => (
              <li key={j}>{l.trim().slice(2)}</li>
            ))}
          </ul>
        );
      }
      return <p key={i}>{block}</p>;
    });
  return <>{blocks}</>;
}
