import { getSettingsSafe } from "@/features/settings/queries";
import { brandImage } from "@/lib/brand-image";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default async function Icon() {
  const { appearance } = await getSettingsSafe();
  return brandImage({ ...size, primary: appearance.primary, wordmark: false });
}
