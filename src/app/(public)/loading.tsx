import { Container } from "@/components/articles/bits";

/**
 * Shown the moment a reader opens another page, while it loads (so a click always gets instant feedback).
 * The header and footer stay in place; only the content area shows this skeleton.
 */
export default function PublicLoading() {
  const bar = "animate-pulse rounded-3xl bg-surface";
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="h-40 animate-pulse bg-surface/70 sm:h-52" />
      <Container className="space-y-6 py-8 sm:py-12">
        <div className={`${bar} h-8 w-56`} />
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="space-y-3">
              <div className={`${bar} aspect-[16/10]`} />
              <div className="h-4 w-11/12 animate-pulse rounded bg-surface" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-surface" />
            </div>
          ))}
        </div>
      </Container>
    </div>
  );
}
