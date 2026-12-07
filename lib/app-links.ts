// Where the apps are: releases of this repository serve as the download
// page (no separate app store presence yet).
export const APP_STORE_URL = "https://github.com/Aryan012334/UNPAUSE/releases";
export const ANDROID_APK_URL = "https://github.com/Aryan012334/UNPAUSE/releases";
export const DOWNLOAD_URL = "https://github.com/Aryan012334/UNPAUSE/releases";

export type PhoneSystem = "ios" | "android";

// The phone or tablet a browser runs on, from its user agent (iPadOS
// names itself a Mac with a touch screen).
export function phoneSystem(
  userAgent: string,
  touchPoints = 0,
): PhoneSystem | null {
  if (/Android/i.test(userAgent)) return "android";
  if (/iPhone|iPad|iPod/i.test(userAgent)) return "ios";
  if (/Macintosh/.test(userAgent) && touchPoints > 1) return "ios";
  return null;
}
