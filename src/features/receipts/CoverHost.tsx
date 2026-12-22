import { useRef, useState } from "react";
import { Image, Modal, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/components/buttons/Button";
import { Text } from "@/components/Text";
import { boxBetween, boxPixels, fitInside, type CoverBox, type Size } from "@/domain/coverBoxes";
import { haptic } from "@/services/haptics";
import type { PreparedPhoto } from "@/services/media/photos";
import { themed } from "@/theme/themed";
import { color, layout, space } from "@/theme/tokens";
import { a11yHidden } from "@/utils/a11y";
import { burnBoxes } from "./burnBoxes";
import { usePendingCover } from "./coverStore";

/** Shows the receipt that was just picked, over whatever screen asked for it. Mounted once, in app/_layout.tsx. */
export function CoverHost() {
  const pending = usePendingCover();
  if (!pending) return null;
  return (
    <Modal visible animationType="slide" onRequestClose={() => pending.done(null)}>
      <CoverEditor key={pending.photo.uri} photo={pending.photo} onDone={pending.done} />
    </Modal>
  );
}

const TOP: CoverBox = { x: 0, y: 0, w: 1, h: 0.25 };
const BOTTOM: CoverBox = { x: 0, y: 0.75, w: 1, h: 0.25 };

/**
 * Drag on the photo to put a black box over a name, address or card number. The boxes are painted into a new file, so
 * the covered details never leave the phone. Cover top and Cover bottom do the same without drawing.
 */
export function CoverEditor({ photo, onDone }: { photo: PreparedPhoto; onDone: (p: PreparedPhoto | null) => void }) {
  const insets = useSafeAreaInsets();
  const preview = useRef<View>(null);
  const [room, setRoom] = useState<Size>({ width: 0, height: 0 });
  const [boxes, setBoxes] = useState<CoverBox[]>([]);
  const [drag, setDrag] = useState<{ from: Point; page: Point; to: Point } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const shown = fitInside(photo, room);
  const drawing = drag ? boxBetween(drag.from, drag.to, shown) : null;

  const grant = (e: GestureResponderEvent) => {
    const { locationX, locationY, pageX, pageY } = e.nativeEvent;
    const from = { x: locationX, y: locationY };
    setDrag({ from, page: { x: pageX, y: pageY }, to: from });
  };
  // from the page position, which stays steady when the finger leaves the photo
  const move = (e: GestureResponderEvent) => {
    const { pageX, pageY } = e.nativeEvent;
    setDrag((d) => d && { ...d, to: { x: d.from.x + pageX - d.page.x, y: d.from.y + pageY - d.page.y } });
  };
  const release = () => {
    if (drawing) {
      haptic.tap();
      setBoxes((b) => [...b, drawing]);
    }
    setDrag(null);
  };

  const use = async () => {
    if (!boxes.length) return onDone(photo);
    setBusy(true);
    setFailed(false);
    try {
      onDone(await burnBoxes(photo, boxes, preview, shown));
    } catch {
      // never hand back the uncovered photo
      haptic.warning();
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <View
      style={[styles.screen, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.md }]}
      accessibilityViewIsModal
    >
      <View style={{ gap: space.xxs }}>
        <Text variant="title" accessibilityRole="header">
          Cover anything private
        </Text>
        <Text variant="caption" muted>
          Drag over a name, address or card number. What you cover is removed before the photo leaves this device.
        </Text>
      </View>
      <View
        style={styles.room}
        onLayout={(e: LayoutChangeEvent) => {
          const { width, height } = e.nativeEvent.layout;
          setRoom({ width, height });
        }}
      >
        {shown.width > 0 ? (
          <View
            ref={preview}
            collapsable={false}
            style={shown}
            accessible
            accessibilityRole="image"
            accessibilityLabel={`Photo, ${boxes.length} ${boxes.length === 1 ? "part" : "parts"} covered`}
            onStartShouldSetResponder={() => !busy}
            onMoveShouldSetResponder={() => !busy}
            onResponderTerminationRequest={() => false}
            onResponderGrant={grant}
            onResponderMove={move}
            onResponderRelease={release}
            onResponderTerminate={() => setDrag(null)}
          >
            <View style={[StyleSheet.absoluteFill, { pointerEvents: "none" }]} {...a11yHidden}>
              <Image source={{ uri: photo.uri }} style={shown} alt="" />
              {[...boxes, ...(drawing ? [drawing] : [])].map((b, i) => (
                <View key={i} style={[styles.box, boxPixels(b, shown)]} />
              ))}
            </View>
          </View>
        ) : null}
      </View>
      <View style={styles.row}>
        <Button title="Cover top" variant="secondary" disabled={busy} onPress={() => setBoxes((b) => [...b, TOP])} />
        <Button
          title="Cover bottom"
          variant="secondary"
          disabled={busy}
          onPress={() => setBoxes((b) => [...b, BOTTOM])}
        />
        <Button
          title="Undo"
          variant="secondary"
          disabled={busy || !boxes.length}
          onPress={() => setBoxes((b) => b.slice(0, -1))}
        />
      </View>
      {failed ? (
        <Text accessibilityLiveRegion="polite">
          Couldn&apos;t cover that photo, so nothing was added. Try again, or cancel and take a new one.
        </Text>
      ) : null}
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Button title="Cancel" variant="secondary" fullWidth disabled={busy} onPress={() => onDone(null)} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title={boxes.length ? "Cover and use" : "Use photo"} fullWidth loading={busy} onPress={use} />
        </View>
      </View>
    </View>
  );
}

type Point = { x: number; y: number };

const styles = themed(() =>
  StyleSheet.create({
    screen: {
      flex: 1,
      gap: space.md,
      paddingHorizontal: layout.screenGutter,
      backgroundColor: color.background,
    },
    room: { flex: 1, alignItems: "center", justifyContent: "center" },
    // true black, not a theme colour: it's part of the picture
    box: { position: "absolute", backgroundColor: "#000000" },
    row: { flexDirection: "row", gap: space.sm, flexWrap: "wrap" },
  }),
);
