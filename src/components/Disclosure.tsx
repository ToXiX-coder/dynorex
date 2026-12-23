import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ChevronIcon } from "@/components/icons";
import { Text } from "@/components/Text";
import { withPress } from "@/theme/press";
import { themed } from "@/theme/themed";
import { color, radius, space, touch } from "@/theme/tokens";
import { a11yHidden } from "@/utils/a11y";

/** A fold: a title row (with what's inside) that shows or hides its content. The parent owns whether it's open. */
export function Disclosure({
  title,
  detail,
  open,
  onToggle,
  inCard = false,
  children,
}: {
  title: string;
  detail?: string;
  open: boolean;
  onToggle: (open: boolean) => void;
  /** inside a Card: lines up with the fields around it instead of drawing its own box */
  inCard?: boolean;
  children: ReactNode;
}) {
  return (
    <View style={{ gap: inCard ? space.sm : space.lg }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityHint={detail}
        accessibilityState={{ expanded: open }}
        onPress={() => onToggle(!open)}
        style={withPress({ minHeight: touch.min })}
      >
        <View style={[styles.row, inCard && styles.bare]}>
          <View style={{ flex: 1, gap: space.xxs }}>
            <Text variant="bodyStrong">{title}</Text>
            {detail && !open ? (
              <Text variant="caption" muted>
                {detail}
              </Text>
            ) : null}
          </View>
          <View {...a11yHidden} style={{ transform: [{ rotate: open ? "-90deg" : "90deg" }] }}>
            <ChevronIcon color={color.textMuted} />
          </View>
        </View>
      </Pressable>
      {open ? children : null}
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      minHeight: touch.min,
      paddingHorizontal: space.lg,
      paddingVertical: space.md,
      borderRadius: radius.lg,
      backgroundColor: color.surface,
    },
    bare: { paddingHorizontal: 0, paddingVertical: 0, borderRadius: 0, backgroundColor: "transparent" },
  }),
);
