// Recovery Engine — device session ID.
// A lightweight, privacy-conscious identifier for the current client/device
// session. It is generated in the browser and stored in localStorage (not a
// cookie, so it does not cross subdomains). It is not a stable device
// fingerprint — it can be cleared by the user and is not used for tracking.
// On the server it is accepted as a string; we do not validate it as a UUID
// to remain compatible with future client implementations.

import { randomUUID } from "node:crypto";

export const DEVICE_SESSION_KEY = "unpause_device_session";

// Server-side: generate a fresh device session ID (for seeding/testing).
export function newDeviceSessionId(): string {
  return randomUUID();
}

// A device-class guess from the user-agent string (server side, best-effort).
export function guessDeviceClass(userAgent: string | null | undefined): "desktop" | "tablet" | "phone" | "unknown" {
  if (!userAgent) return "unknown";
  const ua = userAgent.toLowerCase();
  if (/ipad|tablet|kindle|playbook/.test(ua)) return "tablet";
  if (/mobile|android|iphone|ipod|windows phone|blackberry/.test(ua)) return "phone";
  if (/windows|macintosh|linux|x11/.test(ua)) return "desktop";
  return "unknown";
}
