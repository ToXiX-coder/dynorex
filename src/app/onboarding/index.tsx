import { Redirect, router } from "expo-router";
import { useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { Button } from "@/components/buttons/Button";
import { InlineError } from "@/components/feedback/Inline";
import { YearField } from "@/components/forms/PickerFields";
import { Segmented } from "@/components/forms/Segmented";
import { SelectField } from "@/components/forms/SelectField";
import { Text } from "@/components/Text";
import { makeOptions } from "@/domain/catalog";
import { catalogModels } from "@/domain/modelCatalog";
import { EBIKE_MAKES, MOTORCYCLE_MAKES, starterModels } from "@/domain/twoWheelCatalog";
import { VEHICLE_KINDS, type VehicleKind } from "@/domain/vehicleKind";
import { useAuth } from "@/features/auth/AuthProvider";
import { OnboardingFrame } from "@/features/onboarding/OnboardingFrame";
import { profileService } from "@/features/profiles/profileService";
import { useAction } from "@/hooks/useAction";
import { space } from "@/theme/tokens";

const MAX_YEAR = new Date().getFullYear() + 2;
/** onboarding_step 2 = the vehicle is dealt with, only the goal is left (the old photo step was 1 to 2, D-88) */
const TO_GOAL = 2;

/**
 * Step 1: "What do you drive?" Saves a real PRIVATE vehicle: type, year, make and model, picked from the lists that
 * ship with the app (typing anything works too). Name, photo, VIN and the rest are added from the vehicle's page.
 * Resumes on the goal if onboarding was left part-way (the step is stored on the server).
 */
export default function StepVehicle() {
  const { profile } = useAuth();
  const [kind, setKind] = useState<VehicleKind>("car");
  const [year, setYear] = useState("");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [openModel, setOpenModel] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // If the vehicle saved but the step update failed, a retry must not add the vehicle twice.
  const vehicleSaved = useRef(false);
  const save = useAction(async () => {
    if (vehicleSaved.current) return profileService.setOnboardingStep(TO_GOAL);
    const r = await profileService.addFirstVehicle({
      kind,
      year: Number(year),
      make: make.trim(),
      model: model.trim(),
    });
    if (!r.ok) return r;
    vehicleSaved.current = true;
    return profileService.setOnboardingStep(TO_GOAL);
  });
  const later = useAction(() => profileService.setOnboardingStep(TO_GOAL));

  const hasYear = /^\d{4}$/.test(year);
  const makes = useMemo(
    () =>
      kind === "car"
        ? makeOptions(null)
        : (kind === "motorcycle" ? MOTORCYCLE_MAKES : EBIKE_MAKES).map((m) => ({ value: m, label: m })),
    [kind],
  );
  const models = useMemo(() => {
    if (!make.trim() || (kind === "car" && !hasYear)) return [];
    const names = kind === "car" ? catalogModels(make.trim(), Number(year)) : starterModels(kind, make.trim());
    return names.map((n) => ({ value: n, label: n }));
  }, [kind, make, year, hasYear]);

  if ((profile?.onboarding_step ?? 0) >= 1) return <Redirect href="/onboarding/goal" />;

  const brand = kind === "ebike" ? "brand" : "make";
  const validate = () => {
    const e: Record<string, string> = {};
    const y = Number(year);
    if (!hasYear || y < 1886 || y > MAX_YEAR) e.year = `Enter a year from 1886 to ${MAX_YEAR}`;
    if (!make.trim()) e.make = `Choose the ${brand}`;
    if (!model.trim()) e.model = "Choose the model";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  return (
    <OnboardingFrame step={1} torq="excited">
      <Text muted>Three quick picks. It stays private until you choose to share it.</Text>
      <Segmented
        label="Vehicle type"
        options={VEHICLE_KINDS}
        value={kind}
        onChange={(k) => {
          if (k === kind) return;
          setKind(k);
          setMake("");
          setModel("");
          setErrors({});
        }}
      />
      <YearField
        label="Year"
        required
        value={year}
        onChange={setYear}
        min={1886}
        max={MAX_YEAR}
        start={new Date().getFullYear() - 10}
        error={errors.year}
      />
      <SelectField
        label={kind === "ebike" ? "Brand" : "Make"}
        required
        value={make}
        options={makes}
        placeholder={`Choose ${brand}`}
        searchPlaceholder={`Search ${brand}s, or type your own`}
        onChange={(v) => {
          if (v !== make) {
            setModel("");
            // straight on to the models, once there's a year to list them by
            if (v && (kind !== "car" || hasYear)) setOpenModel((n) => n + 1);
          }
          setMake(v.slice(0, 50));
        }}
        error={errors.make}
      />
      <SelectField
        label="Model"
        required
        value={model}
        options={models}
        placeholder="Choose model"
        searchPlaceholder="Search models, or type your own"
        openSignal={openModel}
        emptyText={
          make.trim() && (kind !== "car" || hasYear)
            ? `No ${make.trim()} models listed. Type yours above.`
            : `Pick a year and ${brand} first, or type your model.`
        }
        onChange={(v) => setModel(v.slice(0, 50))}
        error={errors.model}
      />
      {save.error ? <InlineError kind={save.error.key} /> : null}
      {later.error ? <InlineError kind={later.error.key} /> : null}
      <View style={{ gap: space.sm }}>
        <Button
          title="Save and continue"
          loading={save.busy}
          onPress={async () => {
            if (!validate()) return;
            const r = await save.run();
            if (r?.ok) router.replace("/onboarding/goal");
          }}
        />
        <Button
          title="I'll add it later"
          variant="secondary"
          loading={later.busy}
          onPress={async () => {
            const r = await later.run();
            if (r?.ok) router.replace("/onboarding/goal");
          }}
        />
      </View>
    </OnboardingFrame>
  );
}
