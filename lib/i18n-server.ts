// The reader's language on the server (pages, layouts, API answers).
// UNPAUSE is English-only: requestLocale() always returns "en" (or "en-US"
// for US regional formatting). Non-English locales stored in user profiles
// or cookies are silently overridden to English for UI rendering.
//
// The underlying pickLocale/translate machinery still works for server-side
// email/notification generation (lib/mail.ts etc.) where user preferences
// may be respected.
import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, pickLocale, translate, type Locale } from "./i18n";
import { translateLabel } from "./i18n-labels";
import { currentUser } from "./auth";
import { fixedLanguage } from "./user-locale";
import { ensureCatalog } from "./i18n-catalogs-server";
import { productText } from "./product-brand";

// UNPAUSE enforces English-only in the UI by restricting what requestLocale
// returns to "en" or "en-US".
function toEnglishLocale(locale: Locale): Locale {
  if (locale === "en-US") return "en-US";
  return "en";
}

// Returns "en" or "en-US" always. The user's browser language and stored
// non-English preferences are silently treated as English.
export async function requestLocale(): Promise<Locale> {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  // Check for en-US specifically (the only non-"en" locale still offered).
  const rawLocale = await profileLanguage() ?? pickLocale(cookieStore.get(LOCALE_COOKIE)?.value, headerStore.get("accept-language"));
  const locale = toEnglishLocale(rawLocale);
  // No catalogue needed for English.
  await ensureCatalog(locale);
  return locale;
}

async function profileLanguage() {
  try {
    const user = await currentUser();
    return user && !user.demo ? (await fixedLanguage(user.id)) : null;
  } catch {
    return null;
  }
}

// Like useT(): t(de, en), or t(label) for the German tables in lib.
export async function serverT() {
  const locale = await requestLocale();
  const pick = translate(locale);
  return (de: string, en?: string) =>
    productText(en === undefined ? translateLabel(de, locale) : pick(de, en));
}
