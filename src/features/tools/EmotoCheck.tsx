import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { Linking, Share, View } from "react-native";
import { Button } from "@/components/buttons/Button";
import { Chip } from "@/components/buttons/Chip";
import { Card } from "@/components/cards/Card";
import { InlineNotice, TextLink } from "@/components/feedback/Inline";
import { TextField } from "@/components/forms/TextField";
import { SectionHeader } from "@/components/SectionHeader";
import { Text } from "@/components/Text";
import {
  BLANK_EMOTO,
  emotoFlags,
  emotoMessage,
  emotoTodo,
  NICB_URL,
  type EmotoAnswers,
  type YesNo,
} from "@/domain/emotoCheck";
import { bikeIndexSearchUrl, isFrameShape, isVinShape } from "@/domain/record";
import { space } from "@/theme/tokens";

const KEY = "dynorex:emoto-check:v1";
const open = (url: string) => void Linking.openURL(url).catch(() => {});

function Ask({ q, hint, value, onChange }: { q: string; hint?: string; value: YesNo; onChange: (v: YesNo) => void }) {
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label">{q}</Text>
      {hint ? (
        <Text variant="caption" muted>
          {hint}
        </Text>
      ) : null}
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <Chip
          label="Yes"
          accessibilityLabel={`${q} Yes`}
          selected={value === "yes"}
          onPress={() => onChange(value === "yes" ? null : "yes")}
        />
        <Chip
          label="No"
          accessibilityLabel={`${q} No`}
          selected={value === "no"}
          onPress={() => onChange(value === "no" ? null : "no")}
        />
      </View>
    </View>
  );
}

/** Used e-moto check (D-84): what to look at in person, and the questions it leaves for the seller. */
export function EmotoCheck() {
  const [a, setA] = useState<EmotoAnswers>(BLANK_EMOTO);
  const [fallback, setFallback] = useState<string | null>(null);
  // kept on this device: you'll put the phone down to look at the bike
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(KEY)
      .then((raw) => alive && raw && setA({ ...BLANK_EMOTO, ...(JSON.parse(raw) as Partial<EmotoAnswers>) }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const set =
    <K extends keyof EmotoAnswers>(k: K) =>
    (v: EmotoAnswers[K]) => {
      const next = { ...a, [k]: v };
      setA(next);
      setFallback(null);
      void AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
    };

  const flags = emotoFlags(a);
  const todo = emotoTodo(a);
  const share = async () => {
    const message = emotoMessage(flags);
    try {
      await Share.share({ message });
    } catch {
      setFallback(message); // no share sheet (some browsers): show it to copy
    }
  };

  return (
    <>
      <Card style={{ gap: space.md }}>
        <SectionHeader>Frame number</SectionHeader>
        <TextField
          label="Number on the frame"
          value={a.frame}
          onChangeText={set("frame")}
          autoCapitalize="characters"
          maxLength={40}
          hint="Read it off the frame yourself, by the steering head. Not off the listing."
        />
        {isFrameShape(a.frame) ? (
          <TextLink title="Search Bike Index for it" onPress={() => open(bikeIndexSearchUrl(a.frame))} />
        ) : null}
        <TextLink title="Open 529 Garage" onPress={() => open("https://project529.com/")} />
        {isVinShape(a.frame) ? <TextLink title="Open NICB VINCheck" onPress={() => open(NICB_URL)} /> : null}
        <Text variant="caption" muted>
          Bike Index and 529 Garage are free registries where owners report stolen bikes. A 17-character number may also
          be in NICB&apos;s free insurance theft lookup. Not finding a bike in any of them doesn&apos;t prove it
          isn&apos;t stolen.
        </Text>
        <Ask q="Does it match the listing and paperwork?" value={a.frameMatches} onChange={set("frameMatches")} />
        <Ask
          q="Does it look scratched, filed or painted over?"
          value={a.frameTampered}
          onChange={set("frameTampered")}
        />
        <Ask q="Did they show proof of purchase?" value={a.proof} onChange={set("proof")} />
      </Card>

      <Card style={{ gap: space.md }}>
        <SectionHeader>Battery</SectionHeader>
        <Text variant="caption" muted>
          Ask for it fully charged. The charger&apos;s label shows its output volts: a full pack should read close to
          that.
        </Text>
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <TextField
              label="Volts, fully charged"
              value={a.fullVolts}
              onChangeText={set("fullVolts")}
              keyboardType="decimal-pad"
            />
          </View>
          <View style={{ flex: 1 }}>
            <TextField
              label="Volts on the charger"
              value={a.chargerVolts}
              onChangeText={set("chargerVolts")}
              keyboardType="decimal-pad"
            />
          </View>
        </View>
        <TextField
          label="Charge cycles"
          value={a.cycles}
          onChangeText={set("cycles")}
          keyboardType="number-pad"
          hint="Optional. Some bikes show it on the display or in an app."
        />
        <Ask
          q="Did power sag or cut out on a hard pull?"
          hint="Only test ride where it's allowed, with a helmet on."
          value={a.sag}
          onChange={set("sag")}
        />
        <Ask q="Is a charger included?" value={a.charger} onChange={set("charger")} />
        <Text variant="caption" muted>
          Voltage shows the pack is charged, not how much range is left in it. A shop can test the cells.
        </Text>
      </Card>

      <Card style={{ gap: space.md }}>
        <SectionHeader>Mileage</SectionHeader>
        <TextField
          label="Miles on the display"
          value={a.miles}
          onChangeText={set("miles")}
          keyboardType="decimal-pad"
        />
        <Ask
          q="Has the display been replaced?"
          hint="A new display can start again from zero. Ask, and compare tires, pegs and grips with the number."
          value={a.displayReplaced}
          onChange={set("displayReplaced")}
        />
      </Card>

      <Card featured style={{ gap: space.md }}>
        <SectionHeader>Before you pay</SectionHeader>
        {flags.map((f) => (
          <View key={f.id} style={{ gap: 2 }}>
            <Text variant="label">{f.level === "stop" ? "Stop and ask" : "Ask"}</Text>
            <Text>{f.text}</Text>
          </View>
        ))}
        {todo.length ? <Text muted>{`Still to check: ${todo.join(", ")}.`}</Text> : null}
        {!flags.length && !todo.length ? <Text>Your answers raised no questions.</Text> : null}
        <Text variant="caption" muted>
          A list of things to look at, not an inspection. It can&apos;t tell you a bike is sound or whose it is.
        </Text>
        <View style={{ flexDirection: "row", gap: space.sm, flexWrap: "wrap" }}>
          {flags.length ? <Button title="Send questions to seller" onPress={() => void share()} /> : null}
          <Button
            title="Start over"
            variant="secondary"
            onPress={() => {
              setA(BLANK_EMOTO);
              setFallback(null);
              void AsyncStorage.removeItem(KEY).catch(() => {});
            }}
          />
        </View>
        {fallback ? (
          <InlineNotice title="Questions ready" body="Copy them from here.">
            <Text selectable>{fallback}</Text>
          </InlineNotice>
        ) : null}
      </Card>
    </>
  );
}
