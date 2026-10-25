import { getSettingsSafe } from "@/features/settings/queries";
import { brandImage } from "@/lib/brand-image";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default async function AppleIcon() {
  const { appearance } = await getSettingsSafe();
  return brandImage({ ...size, primary: appearance.primary, wordmark: false });
}
