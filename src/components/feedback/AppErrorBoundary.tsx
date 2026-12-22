import type { ErrorBoundaryProps } from "expo-router";
import { useEffect } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { claimReload, isPageLoadError } from "@/domain/staleBundle";
import { reportError } from "@/services/monitoring/sentry";
import { color } from "@/theme/tokens";
import { ErrorState } from "./States";

// React may render the boundary more than once for one error, so the decision to reload is made once per error.
const decided = new WeakMap<Error, boolean>();
function shouldReload(error: Error): boolean {
  let yes = decided.get(error);
  if (yes === undefined) {
    yes = claimReload(window.sessionStorage, Date.now());
    decided.set(error, yes);
  }
  return yes;
}

/** What shows when a screen crashes or, on the web, when its code can't be downloaded. Without it: a blank page. */
export function AppErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const pageLoad = Platform.OS === "web" && isPageLoadError(error);
  // a tab left open across a new version: reload into it, silently
  const reloading = pageLoad && shouldReload(error);
  useEffect(() => {
    if (reloading) window.location.reload();
    else reportError(error);
  }, [reloading, error]);

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: color.background, justifyContent: "center" }]}>
      {reloading ? null : (
        <ErrorState
          kind={pageLoad ? "pageLoadFailed" : "server"}
          // a failed download is remembered by the browser's module loader, so only a reload can try it again
          onAction={() => (pageLoad ? window.location.reload() : void retry())}
        />
      )}
    </View>
  );
}
