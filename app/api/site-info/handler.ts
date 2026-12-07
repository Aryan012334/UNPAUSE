import { NextResponse } from "next/server";
import { loginOptions } from "@/lib/local-auth";
import { readOnlyState } from "@/lib/instance-read-only";

// Public facts about this instance: whether sign-up is open, and its new
// address after an instance move. Without personal data.
// Note: demo is always false in UNPAUSE — the public demo feature is removed.
export const dynamic = "force-dynamic";
export async function GET() {
  const options = await loginOptions();
  return NextResponse.json(
    { signupOpen: options.signupOpen || (!options.localLogin && options.configured), demo: false, sso: options.configured, movedTo: (await readOnlyState()).movedTo, readOnly: (await readOnlyState()).readOnly },
    { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=60" } },
  );
}
