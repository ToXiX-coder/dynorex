import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable } from "react-native";
import { Card } from "@/components/cards/Card";
import { Text } from "@/components/Text";
import { recordDate, recordSummary } from "@/domain/record";
import { CardLinkHeader } from "@/features/garage/MaintenanceBits";
import type { BuildRecord } from "@/services/supabase/database.types";
import { withPress } from "@/theme/press";
import { space, touch } from "@/theme/tokens";
import { RecordStrip } from "./RecordBits";
import { recordService } from "./recordService";

/**
 * The Build Record on the vehicle screen (D-64): how much of the car's work a buyer could weigh today, and the way
 * in to share it, put it in a listing, or hand it over at a sale.
 */
export function BuildRecordCard({ vehicleId }: { vehicleId: string }) {
  const [rec, setRec] = useState<BuildRecord | null>(null);
  useFocusEffect(
    useCallback(() => {
      void recordService.myRecord(vehicleId).then((r) => r.ok && setRec(r.data));
    }, [vehicleId]),
  );
  const s = rec ? recordSummary(rec.entries) : null;
  const open = () => router.push({ pathname: "/garage/[vehicleId]/record", params: { vehicleId } });
  const line = s
    ? `${s.entries} ${s.entries === 1 ? "entry" : "entries"} · ${s.withPaperwork} with paperwork · ${s.shopConfirmed} shop-confirmed`
    : null;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Open Build Record${line ? `. ${line}` : ""}`}
      onPress={open}
      style={withPress({ minHeight: touch.min })}
    >
      <Card style={{ gap: space.sm }}>
        <CardLinkHeader title="Build Record" action="Open" />
        {rec?.sold_at ? (
          <Text variant="caption">{`Sold ${recordDate(rec.sold_at)}. This is your read-only copy.`}</Text>
        ) : null}
        {s && rec && s.entries > 0 ? (
          <>
            {/* the whole record in one look: taller and brighter marks are better backed */}
            <RecordStrip entries={rec.entries} height={22} />
            <Text variant="caption" muted>
              {`${line}${rec.owners > 1 ? ` · ${rec.owners} owners` : ""}`}
            </Text>
          </>
        ) : rec && !rec.sold_at ? (
          <Text variant="caption" muted>
            Finished mods, services and dyno runs, with what backs each one, for the day you sell.
          </Text>
        ) : null}
      </Card>
    </Pressable>
  );
}
