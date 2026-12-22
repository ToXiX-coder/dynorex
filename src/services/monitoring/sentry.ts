import * as Sentry from "@sentry/react-native";
import { config } from "@/services/config";
import { sentryOptions } from "./sentryOptions";

// iOS and Android. The web has its own version (sentry.web.ts) that loads Sentry only when it's needed.
let started = false;

/** Starts Sentry only when a DSN is configured. All events and breadcrumbs pass the scrubber. */
export function startMonitoring() {
  if (started) return;
  started = true;
  Sentry.init(
    sentryOptions({ dsn: config.sentryDsn ?? undefined, appEnv: config.appEnv, release: config.release }) as Parameters<
      typeof Sentry.init
    >[0],
  );
}

/** One finished timing, in milliseconds since 1970. */
export function reportTiming(name: string, startMs: number, endMs: number) {
  Sentry.startInactiveSpan({ name, op: "app.perf", startTime: startMs / 1000 }).end(endMs / 1000);
}

/** An error the app caught itself (Sentry already sees the uncaught ones). */
export function reportError(error: unknown) {
  Sentry.captureException(error);
}
