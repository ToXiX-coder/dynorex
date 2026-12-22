import { router } from "expo-router";
import { useRef, useState } from "react";
import { Linking, View } from "react-native";
import { Button } from "@/components/buttons/Button";
import { Card } from "@/components/cards/Card";
import { InlineNotice, TextLink } from "@/components/feedback/Inline";
import { TextField } from "@/components/forms/TextField";
import { SectionHeader } from "@/components/SectionHeader";
import { Text } from "@/components/Text";
import { NICB_URL } from "@/domain/emotoCheck";
import { isVinShape, normalizeVin } from "@/domain/record";
import {
  checkDigitOk,
  makeCase,
  NHTSA_RECALLS_URL,
  readVinReport,
  SAMPLE_ROW,
  SAMPLE_VIN,
  TITLE_HISTORY_URL,
  vinName,
  vinProblem,
  type VinReport,
} from "@/domain/vinReport";
import { config } from "@/services/config";
import { lookupVin, recallsFor, type RecallItem } from "@/services/nhtsa";
import { color, space } from "@/theme/tokens";
import { setVinPrefill } from "./vinHandoff";

const open = (url: string) => void Linking.openURL(url).catch(() => {});
const FIRST = 5;
type Recalls = { state: "loading" | "failed" } | { state: "done"; items: RecallItem[] };

/** VIN lookup (D-85): what the factory built, its recalls, and where to check theft and title history. */
export function VinLookup() {
  const [vin, setVin] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [found, setFound] = useState<{ vin: string; report: VinReport; sample: boolean } | null>(null);
  const [recalls, setRecalls] = useState<Recalls | null>(null);
  // an answer that lands after the VIN was changed is dropped
  const run = useRef(0);

  const loadRecalls = async (r: VinReport, id: number) => {
    if (!r.model || !r.year) return setRecalls(null);
    setRecalls({ state: "loading" });
    const res = await recallsFor(r.make, r.model, r.year);
    if (run.current === id) setRecalls(res.ok ? { state: "done", items: res.items } : { state: "failed" });
  };

  const look = async (input: string) => {
    setTried(true);
    if (!isVinShape(input)) return;
    const id = ++run.current;
    const v = normalizeVin(input);
    setBusy(true);
    setNote(null);
    setFound(null);
    setRecalls(null);
    // pitch mode's sample is a saved answer: the demo page can't reach NHTSA
    const sample = config.demoMode && v === SAMPLE_VIN;
    const r = sample ? { ok: true as const, report: readVinReport(SAMPLE_ROW) } : await lookupVin(v);
    if (run.current !== id) return;
    setBusy(false);
    if (!r.ok)
      return setNote(
        config.demoMode
          ? "This demo page can't reach NHTSA. Try the sample VIN to see how it works."
          : "NHTSA didn't answer. Check your connection and try again.",
      );
    if (!r.report) return setNote("NHTSA has nothing for that VIN. Check it against the vehicle and try again.");
    setFound({ vin: v, report: r.report, sample });
    void loadRecalls(r.report, id);
  };

  const change = (t: string) => {
    run.current++;
    setVin(t.toUpperCase());
    setBusy(false);
    setTried(false);
    setNote(null);
    setFound(null);
    setRecalls(null);
  };

  const add = () => {
    if (!found) return;
    const { year, make, model, trim, motorcycle } = found.report;
    setVinPrefill({ vin: found.vin, kind: motorcycle ? "motorcycle" : "car", year, make, model, trim });
    router.push("/garage/new");
  };

  const full = normalizeVin(vin).length >= 17;
  const problem = tried || full ? (vinProblem(vin) ?? (tried && !vin.trim() ? "Enter a VIN" : null)) : null;
  return (
    <>
      <Card style={{ gap: space.md }}>
        <SectionHeader>VIN lookup</SectionHeader>
        <TextField
          label="VIN"
          value={vin}
          onChangeText={change}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={25}
          returnKeyType="search"
          onSubmitEditing={() => void look(vin)}
          hint="17 characters. Read it off the windshield or the door jamb, or a motorcycle's steering head."
          error={problem}
        />
        {isVinShape(vin) && !checkDigitOk(vin) ? (
          <Text variant="caption">
            The check digit doesn&apos;t add up, so there may be a typo. Some vehicles built for outside North America
            don&apos;t use one.
          </Text>
        ) : null}
        <Button title="Look up" loading={busy} onPress={() => void look(vin)} fullWidth />
        {config.demoMode ? (
          <TextLink
            title="Try a sample VIN"
            onPress={() => {
              change(SAMPLE_VIN);
              void look(SAMPLE_VIN);
            }}
          />
        ) : null}
        <View accessibilityLiveRegion="polite">{note ? <Text>{note}</Text> : null}</View>
        <Text variant="caption" muted>
          Look up sends the VIN to NHTSA, the US road safety agency. Dynorex doesn&apos;t keep it unless you add the
          vehicle.
        </Text>
      </Card>

      {found ? (
        <>
          <Card featured style={{ gap: space.sm }}>
            <SectionHeader>{vinName(found.report)}</SectionHeader>
            {found.sample ? (
              <Text variant="caption" muted>
                Sample: a saved NHTSA answer.
              </Text>
            ) : null}
            {found.report.partial ? (
              <InlineNotice
                title="Double-check this one"
                body="NHTSA couldn't read every part of this VIN, so some details may be missing or wrong."
              />
            ) : null}
            {found.report.facts.map((f) => (
              <View
                key={f.label}
                style={{ flexDirection: "row", justifyContent: "space-between", gap: space.md }}
                accessible
                accessibilityLabel={`${f.label}: ${f.value}`}
              >
                <Text muted>{f.label}</Text>
                <Text style={{ flex: 1, textAlign: "right" }}>{f.value}</Text>
              </View>
            ))}
            <Text variant="caption" muted>
              As it left the factory, from NHTSA. If it doesn&apos;t match the vehicle in front of you, ask why.
            </Text>
            <Button title="Add to my garage" onPress={add} fullWidth />
          </Card>

          <RecallList
            name={vinName(found.report)}
            recalls={recalls}
            onRetry={() => void loadRecalls(found.report, run.current)}
          />

          <Card style={{ gap: space.md }}>
            <SectionHeader>Theft and title history</SectionHeader>
            <Text variant="caption" muted>
              This lookup doesn&apos;t cover theft, accidents, salvage titles, mileage or owners. These do, in part:
            </Text>
            {/* their sites ask for the VIN, so it's here to copy */}
            <Text selectable>{found.vin}</Text>
            <TextLink title="Theft and salvage: NICB VINCheck (free)" onPress={() => open(NICB_URL)} />
            <TextLink
              title="Title history: US government's list of sellers (paid)"
              onPress={() => open(TITLE_HISTORY_URL)}
            />
            <Text variant="caption" muted>
              Nothing found in either doesn&apos;t prove a clean past: not every insurer, state or crash is in them.
            </Text>
          </Card>
        </>
      ) : null}
    </>
  );
}

function RecallList({ name, recalls, onRetry }: { name: string; recalls: Recalls | null; onRetry: () => void }) {
  const [all, setAll] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const items = recalls?.state === "done" ? recalls.items : [];
  return (
    <Card style={{ gap: space.md }}>
      <SectionHeader>Recalls</SectionHeader>
      {!recalls ? <Text>NHTSA didn&apos;t name the model and year, so recalls can&apos;t be listed here.</Text> : null}
      {recalls?.state === "loading" ? <Text muted>Checking recalls…</Text> : null}
      {recalls?.state === "failed" ? (
        <>
          <Text>Couldn&apos;t load recalls.</Text>
          <Button title="Try again" variant="secondary" onPress={onRetry} />
        </>
      ) : null}
      {recalls?.state === "done" ? (
        <Text>
          {items.length
            ? `${items.length} ${items.length === 1 ? "recall" : "recalls"} for the ${name}. Not all apply to every one built.`
            : `NHTSA lists none under the name ${name}. Check by VIN to be sure.`}
        </Text>
      ) : null}
      {(all ? items : items.slice(0, FIRST)).map((r) => {
        const title = makeCase((r.component ?? "Recall").split(":")[0]!);
        const shown = openId === r.campaign;
        return (
          <View
            key={r.campaign}
            style={{
              gap: 2,
              borderLeftWidth: 4,
              borderLeftColor: r.park_it ? color.danger : color.border,
              paddingLeft: space.sm,
            }}
          >
            <Text variant="bodyStrong">{`${r.park_it ? "Park it until fixed · " : ""}${title}`}</Text>
            <Text variant="caption" muted>
              {[`Campaign ${r.campaign}`, r.reported_on].filter(Boolean).join(" · ")}
            </Text>
            {shown && r.summary ? <Text variant="caption">{r.summary}</Text> : null}
            {shown && r.remedy ? <Text variant="caption">{`Fix: ${r.remedy}`}</Text> : null}
            <TextLink
              title={shown ? `Hide recall ${r.campaign}` : `Read recall ${r.campaign}`}
              onPress={() => setOpenId(shown ? null : r.campaign)}
            />
          </View>
        );
      })}
      {items.length > FIRST ? (
        <Button
          title={all ? "Show fewer" : `Show all ${items.length}`}
          variant="secondary"
          onPress={() => setAll(!all)}
        />
      ) : null}
      <Text variant="caption" muted>
        Only a search by VIN can show if this exact vehicle still needs a repair. Recall repairs are free.
      </Text>
      <TextLink title="Search recalls by VIN on NHTSA" onPress={() => open(NHTSA_RECALLS_URL)} />
    </Card>
  );
}
