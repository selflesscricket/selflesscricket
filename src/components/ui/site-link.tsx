import NextLink from "next/link";
import type { ComponentProps } from "react";

/**
 * next/link without automatic viewport prefetching. Every prefetch of a server-rendered page is a separate request to
 * the server (billed function time), and a page shows dozens of links. LinkPrefetcher loads a page as soon as the
 * reader points at or touches its link instead, so clicks still open quickly. Pass prefetch to opt back in.
 */
export default function Link({ prefetch = false, ...props }: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={prefetch} {...props} />;
}
