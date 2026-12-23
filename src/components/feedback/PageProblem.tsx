import type { Href } from "expo-router";
import { ErrorState } from "@/components/feedback/States";
import { backOr } from "@/components/navigation/stackOptions";
import { Screen } from "@/components/Screen";
import type { MappedError } from "@/features/auth/errors";

/**
 * A page with nothing to show (D-88). When the load failed (no signal, a server hiccup) it says that and Retry loads it
 * again; "Not found" is only for a page the server says isn't there.
 */
export function PageProblem({
  error,
  onRetry,
  fallback,
}: {
  error: MappedError | null;
  onRetry: () => void;
  fallback?: Href;
}) {
  const failed = error !== null && error.key !== "notConnected";
  return (
    <Screen>
      <ErrorState kind={failed ? error.key : "pageNotFound"} onAction={() => (failed ? onRetry() : backOr(fallback))} />
    </Screen>
  );
}
