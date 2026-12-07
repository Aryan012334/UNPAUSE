// The language for content the server creates on behalf of a request: the
// first workspace, new databases, journal day titles, copies. Set at the
// entry points (API routes, the start page); German outside of a request.
import { AsyncLocalStorage } from "node:async_hooks";
import { translate, type Locale } from "./i18n";
import { withReadMemo } from "./read-memo";
import { ensureCatalog } from "./i18n-catalogs-server";

const store = new AsyncLocalStorage<Locale>();
// UNPAUSE creates product-provided content in English. Explicit scopes remain
// available to tests and non-product integrations, but HTTP locale headers
// and legacy cookies no longer select another product language.
export const contentLocale = (): Locale => store.getStore() ?? "en";
export const withContentLocale = <T>(locale: Locale, fn: () => T): T => store.run(locale, fn);
// ct("Ohne Titel", "Untitled")
export const ct = (de: string, en: string) => translate(contentLocale())(de, en);

export function localeOfRequest(req: Request): Locale {
  void req;
  return "en";
}
// Wraps a route handler so everything it creates follows the reader's
// language (its catalogue loaded first). Permission lookups are remembered
// for the request (lib/read-memo.ts).
export function withRequestLocale<A extends unknown[], R>(
  handler: (req: Request, ...rest: A) => Promise<R>,
) {
  return async (req: Request, ...rest: A) => {
    const locale = localeOfRequest(req);
    await ensureCatalog(locale);
    return await withContentLocale(locale, async () => await withReadMemo(() => handler(req, ...rest)));
  };
}
