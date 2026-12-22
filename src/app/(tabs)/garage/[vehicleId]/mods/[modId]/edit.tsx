import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { InlineNotice } from "@/components/feedback/Inline";
import { ErrorState, LoadingState } from "@/components/feedback/States";
import { Screen } from "@/components/Screen";
import type { DeltaInputs } from "@/domain/validation/build";
import { useAuth } from "@/features/auth/AuthProvider";
import { buildService } from "@/features/garage/buildService";
import { useVehicleKind } from "@/features/garage/useVehicleKind";
import { deltasFromMod, fieldsFromMod, ModFormView, type ModFields } from "@/features/mods/ModFormView";
import { quickLogs } from "@/features/mods/quickLogs";
import { useAction } from "@/hooks/useAction";

/** Edit Mod. Same form and order as Add; photos are managed on the mod page. Input is kept on errors. */
export default function EditMod() {
  const { vehicleId, modId, finish } = useLocalSearchParams<{ vehicleId: string; modId: string; finish?: string }>();
  const mid = String(modId);
  // finishing a quick log (D-82): opens as Complete, for the owner to check and save
  const finishing = finish === "1";
  const { user } = useAuth();
  const kind = useVehicleKind(String(vehicleId));
  const [state, setState] = useState<"loading" | "missing" | "ready">("loading");
  const [fields, setFields] = useState<ModFields>(fieldsFromMod(null));
  const [deltas, setDeltas] = useState<DeltaInputs>(deltasFromMod(null));
  const save = useAction(buildService.updateMod);

  useEffect(() => {
    void buildService.getMod(mid).then((r) => {
      if (!r.ok || !r.data) return setState("missing");
      const f = fieldsFromMod(r.data);
      setFields(finishing && r.data.status === "in_progress" ? { ...f, status: "complete" } : f);
      setDeltas(deltasFromMod(r.data));
      setState("ready");
    });
  }, [mid, finishing]);

  if (state === "loading") return <LoadingState label="Loading mod" />;
  if (state === "missing")
    return (
      <Screen>
        <ErrorState kind="buildNotFound" onAction={() => router.back()} />
      </Screen>
    );

  return (
    <ModFormView
      header={
        finishing ? (
          <InlineNotice
            title="Finish your quick log"
            body="Marked Complete below. Add what you know, then save it to your Build Record."
          />
        ) : null
      }
      fields={fields}
      deltas={deltas}
      onFieldsChange={setFields}
      onDeltasChange={setDeltas}
      photosNote="Add or remove photos on the mod page."
      kind={kind}
      busy={save.busy}
      error={save.error ? (save.error.key === "server" ? "modSaveFailed" : save.error.key) : null}
      submitLabel="Save changes"
      onSubmit={async (form, d) => {
        const r = await save.run(mid, form, d);
        if (!r?.ok) return;
        if (!finishing) return router.back();
        if (user) await quickLogs.remove(user.id, mid);
        router.replace(`/garage/${vehicleId}/mods/${mid}`);
      }}
    />
  );
}
