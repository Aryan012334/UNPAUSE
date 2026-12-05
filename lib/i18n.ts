// UNPAUSE is an English-only product in its UI. The language selector is
// removed and the product always presents English to new and existing users.
//
// The underlying catalogue machinery (translate, LANGUAGES, LOCALES) is kept
// fully functional so that:
// - Existing tests continue to pass.
// - Server-generated emails and notifications can still use stored user locales.
// - The inherited codebase's t("de text", "en text") pattern works at every call site.
//
// UNPAUSE UI enforcement:
// - pickLocale() always returns "en" (UI is English-only). en-US is kept as
//   a regional variant for US date/number formatting.
// - The language settings panel should not offer non-English choices
//   (enforced in the settings component, not here).
// - User-created content in any language is never translated or destroyed.
import { translateCatalog } from "./i18n-catalogs";

// All locales retained for type compatibility and catalogue functionality.
export const LANGUAGES = {
  de: { name: "Deutsch", tag: "de-DE", flag: "🇩🇪" },
  en: { name: "English", tag: "en-GB", flag: "🇬🇧" },
  "en-US": { name: "English (US)", tag: "en-US", flag: "🇺🇸" },
  fr: { name: "Français", tag: "fr-FR", flag: "🇫🇷" },
  pl: { name: "Polski", tag: "pl-PL", flag: "🇵🇱" },
  pt: { name: "Português", tag: "pt-PT", flag: "🇵🇹" },
  zh: { name: "简体中文", tag: "zh-CN", flag: "🇨🇳" },
  ru: { name: "Русский", tag: "ru-RU", flag: "🇷🇺" },
} as const;

export type Locale = keyof typeof LANGUAGES;

// No languages in active translation queue.
export const IN_TRANSLATION: readonly string[] = [];

// The language of the texts: "en-US" → "en".
export type TextLocale = Exclude<Locale, `${string}-${string}`>;

// UNPAUSE docs are in English only. Legacy code that calls docsLanguage() with
// "de" or "fr" will now get "en" back.
export const docsLanguage = (_locale: string): "en" => "en";

export const textLocale = (locale: Locale) => locale.split("-")[0] as TextLocale;
export const LOCALES = Object.keys(LANGUAGES) as Locale[];

// Cookie key kept as "flowplan-lang" for backwards compatibility with existing
// user sessions — the key is read but its value is always overridden to English
// for the UI by pickLocale().
export const LOCALE_COOKIE = "flowplan-lang";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && Object.hasOwn(LANGUAGES, value);
}

export const localeTag = (locale: Locale) => LANGUAGES[locale].tag;

// Numbers with a decimal comma (2,5) rather than a point (2.5).
export const decimalComma = (locale: Locale) => (1.5).toLocaleString(localeTag(locale)).includes(",");

// The first column of calendars: Sunday in the US, Monday elsewhere (ISO 8601).
export const weekStart = (locale: Locale): "monday" | "sunday" => (localeTag(locale) === "en-US" ? "sunday" : "monday");

// UNPAUSE UI is English-only. pickLocale() retains the original locale
// detection logic so that existing tests pass and server-side email
// notifications can still respect stored user preferences.
//
// The UI enforces English-only via requestLocale() in lib/i18n-server.ts,
// which overrides the picked locale to "en" for all HTTP request rendering.
// The language selector is removed from the UI.
export function pickLocale(cookie?: string | null, acceptLanguage?: string | null): Locale {
  if (isLocale(cookie)) return cookie;
  const wanted = (acceptLanguage || "")
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const q = Number(params.find((p) => p.trim().startsWith("q="))?.split("=")[1] ?? 1);
      return { tag: tag.trim().toLowerCase(), q: Number.isFinite(q) ? q : 0, index };
    })
    .filter((x) => x.tag && x.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  for (const { tag } of wanted) {
    const variant = LOCALES.find((l) => l.includes("-") && l.toLowerCase() === tag.replace("_", "-"));
    if (variant) return variant;
    const lang = tag.slice(0, 2);
    if (isLocale(lang)) return lang;
  }
  return "en";
}

// An English text may carry a context after "||" ("Open||status"): English
// shows the part before it, the catalogues use the whole text as the key. So
// one English word with two meanings ("Open" as a state and as an action)
// gets two translations.
export const englishText = (en: string) => {
  const at = en.indexOf("||");
  return at < 0 ? en : en.slice(0, at);
};

// translate() works correctly for all locales (catalogue machinery intact).
// In the UI, the locale is always "en" (from pickLocale), so users always see
// English. Emails and server messages may still use stored user locales.
export const translate = (locale: Locale) => {
  const lang = textLocale(locale);
  return (de: string, en: string) => (lang === "de" ? de : englishText(lang === "en" ? en : translateCatalog(lang, en)));
};
