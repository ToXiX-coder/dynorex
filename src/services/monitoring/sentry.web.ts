import { config } from "@/services/config";
import { sentryOptions } from "./sentryOptions";

/**
 * Sentry on the web. It's about a fifth of the whole download, so it comes in its own file, after the app has
 * started, and only when a DSN is configured. Errors and timings from before it arrives wait here and are sent then.
 */
type SentryModule = typeof import("@sentry/react-native");

const MAX_WAITING = 20;
let started = false;
let sentry: SentryModule | null = null;
let waiting: ((s: SentryModule) => void)[] = [];

function withSentry(fn: (s: SentryModule) => void) {
  if (!config.sentryDsn) return;
  if (sentry) fn(sentry);
  else if (waiting.length < MAX_WAITING) waiting.push(fn);
}

export function startMonitoring() {
  if (started || !config.sentryDsn || typeof window === "undefined") return;
  started = true;
  const onError = (e: ErrorEvent) => reportError(e.error ?? e.message);
  const onRejection = (e: PromiseRejectionEvent) => reportError(e.reason);
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  import("@sentry/react-native")
    .then((s) => {
      s.init(
        sentryOptions({
          dsn: config.sentryDsn ?? undefined,
          appEnv: config.appEnv,
          release: config.release,
        }) as Parameters<typeof s.init>[0],
      );
      // Sentry listens for uncaught errors itself from here
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
      sentry = s;
      const queued = waiting;
      waiting = [];
      queued.forEach((fn) => fn(s));
    })
    .catch(() => {
      // blocked or offline: monitoring must never break the app
    });
}

export function reportTiming(name: string, startMs: number, endMs: number) {
  withSentry((s) => s.startInactiveSpan({ name, op: "app.perf", startTime: startMs / 1000 }).end(endMs / 1000));
}

export function reportError(error: unknown) {
  withSentry((s) => s.captureException(error));
}
