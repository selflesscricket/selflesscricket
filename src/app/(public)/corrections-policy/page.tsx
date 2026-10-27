import { InfoPageView, infoPageMetadata } from "@/components/articles/info-page";
import { INFO_PAGES } from "@/lib/info-pages";

const page = INFO_PAGES[1];
export const metadata = infoPageMetadata(page);

/** Text from Admin → Website → Page text. */
export default function Page() {
  return <InfoPageView page={page} />;
}
