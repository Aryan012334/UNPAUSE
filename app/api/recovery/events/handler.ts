import { sessionIdentityFromRequest } from "@/lib/auth";
import { listCheckpoints } from "@/lib/recovery/checkpoint-service";
import { checkpointAvailabilityCursor, encodeRecoveryEvent } from "@/lib/recovery/events";

export const dynamic = "force-dynamic";

const POLL_MS = 5_000;
const REAUTH_MS = 10_000;
const KEEPALIVE_MS = 15_000;
const MAX_STREAM_MS = 5 * 60_000;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function GET(request: Request) {
  const user = await sessionIdentityFromRequest(request);
  if (!user) return Response.json({ error: "Authentication required" }, { status: 401 });

  const encoder = new TextEncoder();
  let closeStream = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const startedAt = Date.now();
      let lastAuthCheck = startedAt;
      let lastSentAt = startedAt;
      let cursor = "";
      const close = () => {
        if (closed) return;
        closed = true;
        request.signal.removeEventListener("abort", close);
        try { controller.close(); } catch { /* Client disconnected. */ }
      };
      closeStream = close;
      const send = (event: "ready" | "changed" | "revoked") => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(encodeRecoveryEvent(event)));
          lastSentAt = Date.now();
        }
        catch { close(); }
      };
      request.signal.addEventListener("abort", close, { once: true });

      void (async () => {
        try {
          cursor = checkpointAvailabilityCursor(await listCheckpoints(user.id, 10));
          send("ready");
          while (!closed && Date.now() - startedAt < MAX_STREAM_MS) {
            await sleep(POLL_MS);
            if (closed) break;

            if (Date.now() - lastAuthCheck >= REAUTH_MS) {
              lastAuthCheck = Date.now();
              const current = await sessionIdentityFromRequest(request);
              if (!current || current.id !== user.id) {
                send("revoked");
                close();
                break;
              }
            }

            const next = checkpointAvailabilityCursor(await listCheckpoints(user.id, 10));
            if (next !== cursor) {
              cursor = next;
              send("changed");
            }
            if (!closed && Date.now() - lastSentAt >= KEEPALIVE_MS) {
              // Keep proxies from closing a quiet stream without exposing data.
              try { controller.enqueue(encoder.encode(": keepalive\n\n")); lastSentAt = Date.now(); } catch { close(); }
            }
          }
        } catch (error) {
          if (!closed) {
            console.error("[recovery] availability stream failed:", error instanceof Error ? error.message : "unknown error");
            close();
          }
        } finally {
          close();
        }
      })();
    },
    cancel() { closeStream(); },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
