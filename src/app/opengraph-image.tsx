import { getSettingsSafe } from "@/features/settings/queries";
import { brandImage } from "@/lib/brand-image";

export const alt = "Selfless Cricket";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const { appearance } = await getSettingsSafe();
  return brandImage({ ...size, primary: appearance.primary, wordmark: true });
}
