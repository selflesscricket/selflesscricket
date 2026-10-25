"use client";

import { ChevronDown, Loader2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { ArticleCard } from "@/types/content";
import { StoryCard } from "./article-card";

/** Appends further pages of latest stories; the first page is server-rendered. */
export function LoadMore({ initialPage, pages, exclude }: { initialPage: number; pages: number; exclude: string[] }) {
  const [page, setPage] = useState(initialPage);
  const [items, setItems] = useState<ArticleCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch(`/api/articles?page=${page + 1}`);
      if (!res.ok) throw new Error();
      const body = (await res.json()) as { items: ArticleCard[] };
      const seen = new Set([...exclude, ...items.map((i) => i.id)]);
      setItems((cur) => [...cur, ...body.items.filter((i) => !seen.has(i.id))]);
      setPage((p) => p + 1);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {items.length > 0 && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {items.map((a) => (
            <StoryCard key={a.id} a={a} />
          ))}
        </div>
      )}
      {page < pages && (
        <div className="mt-8 text-center">
          <Button variant="secondary" size="lg" onClick={load} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronDown className="h-4 w-4" />} Load more stories
          </Button>
          {error && <p className="mt-2 text-sm text-danger">Could not load more stories. Try again.</p>}
        </div>
      )}
    </>
  );
}
