"use client";

export type RecoveryAvailabilityEvent = "ready" | "changed" | "revoked";

type SourceLike = {
  onmessage: ((event: { data: string }) => void) | null;
  close(): void;
};

export function openRecoveryAvailability(
  onEvent: (event: RecoveryAvailabilityEvent) => void,
  createSource: (url: string) => SourceLike = (url) => new EventSource(url) as unknown as SourceLike,
): () => void {
  const source = createSource("/api/recovery/events");
  let closed = false;
  source.onmessage = (event) => {
    try {
      const value = JSON.parse(event.data) as { type?: unknown };
      if (value.type === "ready" || value.type === "changed" || value.type === "revoked") {
        onEvent(value.type);
        if (value.type === "revoked") {
          closed = true;
          source.close();
        }
      }
    } catch {
      // Ignore malformed data and keep the stream alive.
    }
  };
  return () => {
    if (closed) return;
    closed = true;
    source.close();
  };
}
