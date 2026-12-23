import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Image, View } from "react-native";
import { CategoryGrid, categoryLabel } from "@/components/build/BuildBits";
import { UploadList } from "@/components/build/UploadList";
import { Button } from "@/components/buttons/Button";
import { InlineError, InlineNotice } from "@/components/feedback/Inline";
import { TextField } from "@/components/forms/TextField";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { categoryForModName } from "@/domain/catalog";
import { ERROR_COPY, type ErrorKey } from "@/domain/copy/errors";
import { modFormSchema, type ModCategoryId } from "@/domain/validation/build";
import { useAuth } from "@/features/auth/AuthProvider";
import { buildService } from "@/features/garage/buildService";
import { usePhotoUploads } from "@/features/garage/usePhotoUploads";
import { useVehicleKind } from "@/features/garage/useVehicleKind";
import { drafts } from "@/features/mods/drafts";
import { fieldsFromMod } from "@/features/mods/ModFormView";
import { quickLogs } from "@/features/mods/quickLogs";
import { pickReceipt } from "@/features/receipts/coverStore";
import { useAction } from "@/hooks/useAction";
import { useOnline } from "@/hooks/useNetwork";
import { analytics } from "@/services/analytics";
import { haptic } from "@/services/haptics";
import type { PreparedPhoto } from "@/services/media/photos";
import { radius, space } from "@/theme/tokens";

/**
 * Quick log (D-82): a receipt photo and one line, for when you're standing in the garage with dirty hands. Saved as an
 * In Progress mod, which stays off the Build Record until the owner finishes it.
 */
export default function QuickLog() {
  // `job`: what a shop just finished, from its request (D-88)
  const { vehicleId, job } = useLocalSearchParams<{ vehicleId: string; job?: string }>();
  const vid = String(vehicleId);
  const kind = useVehicleKind(vid);
  const { user } = useAuth();
  const online = useOnline();
  const [line, setLine] = useState(typeof job === "string" ? job.slice(0, 120) : "");
  const [picked, setPicked] = useState<ModCategoryId | null>(null);
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [photoError, setPhotoError] = useState<ErrorKey | null>(null);
  const [problems, setProblems] = useState<{ line?: string; category?: string }>({});
  const [done, setDone] = useState<{ id: string } | "offline" | null>(null);
  // one ref for the life of the screen, so a retry can't save it twice
  const [clientRef] = useState(() => drafts.newRef());
  const save = useAction(buildService.createMod);
  const uploads = usePhotoUploads();

  const guess = categoryForModName(line, kind);
  const category = picked ?? guess;
  const askCategory = !guess && line.trim().length > 0;

  const snap = async (src: "camera" | "library") => {
    setPhotoError(null);
    const r = await pickReceipt(src);
    if (!r.ok) return setPhotoError(r.error.key);
    if (r.data) setPhoto(r.data);
  };

  const submit = async () => {
    if (!user) return;
    const fields = { ...fieldsFromMod(null), name: line.trim(), category: category ?? "", status: "in_progress" };
    const form = modFormSchema.safeParse(fields);
    if (!form.success) {
      return setProblems({
        line: line.trim() ? undefined : 'Say what it was, like "BC coilovers"',
        category: category ? undefined : "Pick a category",
      });
    }
    setProblems({});
    if (online === false) {
      await drafts.save(user.id, {
        clientRef,
        vehicleId: vid,
        fields,
        deltas: {},
        queued: true,
        quick: true,
        updatedAt: Date.now(),
      });
      return setDone("offline");
    }
    const r = await save.run(vid, form.data, { schema_version: 1 }, clientRef);
    if (!r?.ok) return haptic.warning();
    haptic.success();
    await quickLogs.add(user.id, r.data);
    analytics.track("mod_added", {
      category: form.data.category,
      status: "in_progress",
      has_photos: false,
      has_cost: false,
    });
    setDone({ id: r.data });
    if (photo) {
      analytics.track("proof_logged", { kind: "receipt" });
      void uploads.add(photo, { kind: "receipt", vehicleId: vid, modId: r.data });
    }
  };

  if (done === "offline")
    return (
      <Screen>
        <InlineNotice title={ERROR_COPY.savedOffline.title} body={ERROR_COPY.savedOffline.body} />
        {photo ? (
          <Text>The receipt photo wasn&apos;t kept. Add it to the mod once you&apos;re back online.</Text>
        ) : null}
        <Button title="Done" onPress={() => router.replace(`/garage/${vid}`)} />
      </Screen>
    );

  if (done)
    return (
      <Screen>
        <InlineNotice
          title="Logged"
          body="Saved as In Progress. Finish it when you have time and it joins your Build Record."
        />
        <UploadList
          items={uploads.items}
          onRetry={uploads.retry}
          onCancel={uploads.cancel}
          onDismiss={uploads.dismiss}
        />
        <Button
          title={uploads.busy ? "Uploading receipt" : "Done"}
          disabled={uploads.busy}
          onPress={() => router.replace(`/garage/${vid}`)}
        />
        <Button
          title="Finish it now"
          variant="secondary"
          disabled={uploads.busy}
          onPress={() =>
            router.replace({
              pathname: "/garage/[vehicleId]/mods/[modId]/edit",
              params: { vehicleId: vid, modId: done.id, finish: "1" },
            })
          }
        />
      </Screen>
    );

  return (
    <Screen>
      <Text variant="caption" muted>
        Snap the receipt, say what it was, done. Add the rest later.
      </Text>
      {photo ? (
        <Image
          source={{ uri: photo.uri }}
          alt="Your receipt"
          resizeMode="contain"
          style={{ width: "100%", height: 200, borderRadius: radius.md }}
        />
      ) : null}
      <View style={{ flexDirection: "row", gap: space.sm, flexWrap: "wrap" }}>
        <Button
          title={photo ? "Retake" : "Snap receipt"}
          variant={photo ? "secondary" : "primary"}
          disabled={save.busy}
          onPress={() => void snap("camera")}
        />
        <Button title="Choose photo" variant="secondary" disabled={save.busy} onPress={() => void snap("library")} />
      </View>
      {photoError ? <InlineError kind={photoError} /> : null}
      <TextField
        label="What was it?"
        value={line}
        onChangeText={setLine}
        maxLength={120}
        placeholder="BC coilovers"
        error={problems.line}
        hint={guess ? `Goes under ${categoryLabel(guess)}` : undefined}
      />
      {askCategory ? <CategoryGrid value={picked} onChange={setPicked} error={problems.category} kind={kind} /> : null}
      {save.error ? <InlineError kind={save.error.key === "server" ? "modSaveFailed" : save.error.key} /> : null}
      <Button title="Save" fullWidth loading={save.busy} onPress={() => void submit()} />
    </Screen>
  );
}
