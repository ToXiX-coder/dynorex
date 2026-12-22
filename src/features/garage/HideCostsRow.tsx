import { Switch, View } from "react-native";
import { Text } from "@/components/Text";
import { color, space, touch } from "@/theme/tokens";
import { setCostsHidden, useMoney } from "./moneyPrivacy";

/** The "Hide costs" switch (D-83), on the Costs screen and in Privacy settings. */
export function HideCostsRow() {
  const { hidden } = useMoney();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: touch.min }}>
      <View style={{ flex: 1 }}>
        <Text>Hide costs</Text>
        <Text variant="caption" muted>
          Covers the amounts in your garage on this device, so you can show someone your phone. Edit forms and lists you
          share still have them.
        </Text>
      </View>
      <Switch
        value={hidden}
        onValueChange={setCostsHidden}
        trackColor={{ true: color.accent, false: color.border }}
        accessibilityLabel="Hide costs"
      />
    </View>
  );
}
