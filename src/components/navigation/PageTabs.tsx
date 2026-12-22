import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { haptic } from "@/services/haptics";
import { themed } from "@/theme/themed";
import { color, radius, space, touch } from "@/theme/tokens";

export interface PageTab<T extends string> {
  id: T;
  label: string;
  /** how many things inside need attention; shown beside the label and read out */
  alerts?: number;
}

/**
 * Tabs inside a long screen (D-80), so what someone came for is one tap away instead of screens of scrolling. The
 * chosen tab is filled as well as bold, never colour alone. Pair with `TabPanel`.
 */
export function PageTabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
}: {
  /** what the tabs switch, for screen readers */
  label: string;
  tabs: readonly PageTab<T>[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <View style={styles.bar} accessibilityRole="tablist" accessibilityLabel={label}>
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <Pressable
            key={t.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t.alerts ? `${t.label}, ${t.alerts} to look at` : t.label}
            onPress={() => {
              if (on) return;
              haptic.tap();
              onChange(t.id);
            }}
            style={({ pressed }) => [styles.tab, on && styles.on, pressed && !on && styles.pressed]}
          >
            <Text variant="label" numberOfLines={1} style={{ color: on ? color.background : color.text }}>
              {t.label}
            </Text>
            {t.alerts ? (
              <View style={styles.badge}>
                <Text variant="caption" style={styles.badgeText}>
                  {String(t.alerts)}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** One tab's content. Kept mounted once shown, so switching back is instant and nothing typed is lost. */
export function TabPanel({ active, children }: { active: boolean; children: ReactNode }) {
  return <View style={active ? styles.panel : styles.hidden}>{children}</View>;
}

const styles = themed(() =>
  StyleSheet.create({
    bar: { flexDirection: "row", backgroundColor: color.surface, borderRadius: radius.md, padding: 3, gap: 3 },
    tab: {
      flex: 1,
      minHeight: touch.min,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: space.xs,
      borderRadius: radius.sm,
      paddingHorizontal: space.xs,
    },
    on: { backgroundColor: color.text },
    pressed: { opacity: 0.7 },
    badge: {
      minWidth: 20,
      height: 20,
      borderRadius: radius.pill,
      paddingHorizontal: space.xs,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: color.accent,
    },
    badgeText: { color: color.onAccent, fontWeight: "800", lineHeight: 18 },
    panel: { gap: space.lg },
    hidden: { display: "none" },
  }),
);
