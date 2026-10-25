import { getSettingsSafe } from "@/features/settings/queries";
import { brandImage } from "@/lib/brand-image";

export const revalidate = 3600;

/** Square logo PNG for structured data (Organization.logo) and social profiles. */
export async function GET() {
  const { appearance } = await getSettingsSafe();
  return brandImage({ width: 512, height: 512, primary: appearance.primary, wordmark: false });
}
