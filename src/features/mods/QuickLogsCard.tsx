import { router } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Button } from "@/components/buttons/Button";
import { Card } from "@/components/cards/Card";
import { Text } from "@/components/Text";
import { useAuth } from "@/features/auth/AuthProvider";
import { space } from "@/theme/tokens";
import { quickLogs, unfinished } from "./quickLogs";

/** On the Mods tab: quick logs that still need their details (D-82). Nothing when there are none. */
export function QuickLogsCard({
  vehicleId,
  mods,
}: {
  vehicleId: string;
  mods: readonly { id: string; name: string; status: string }[];
}) {
  const userId = useAuth().user?.id;
  const [ids, setIds] = useState<string[]>([]);
  // reads again whenever the page reloads its mods (it does on every return to the screen)
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    void quickLogs.list(userId).then((x) => alive && setIds(x));
    return () => {
      alive = false;
    };
  }, [userId, mods]);
  const todo = unfinished(ids, mods);
  if (!todo.length) return null;
  return (
    <Card style={{ gap: space.sm }}>
      <Text variant="title">{todo.length === 1 ? "Finish your quick log" : `Finish ${todo.length} quick logs`}</Text>
      <Text variant="caption" muted>
        Add the details and mark it Complete to put it on your Build Record.
      </Text>
      {todo.map((m) => (
        <View key={m.id} style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <Text variant="bodyStrong" style={{ flex: 1 }}>
            {m.name}
          </Text>
          <Button
            title="Finish"
            variant="secondary"
            accessibilityLabel={`Finish ${m.name}`}
            onPress={() =>
              router.push({
                pathname: "/garage/[vehicleId]/mods/[modId]/edit",
                params: { vehicleId, modId: m.id, finish: "1" },
              })
            }
          />
        </View>
      ))}
    </Card>
  );
}
