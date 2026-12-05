// The public demo feature has been removed from UNPAUSE.
// This route redirects to the sign-in page.
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export default function DemoPage() {
  redirect("/login");
}
