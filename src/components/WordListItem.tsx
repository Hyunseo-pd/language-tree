import { Fonts, FontSizes, Palette, Spacing, FontWeights } from "@/constants/theme";
import { useEffect, useState } from "react";
import { Animated, Pressable, StyleSheet, Text } from "react-native";
import ReanimatedSwipeable from "react-native-gesture-handler/ReanimatedSwipeable";

type Props = {
  label: string;
  meaning?: string;
  result?: "known" | "unknown";
  showMeaning?: boolean;
  highlightSequence?: number;
  onHighlightComplete?: (sequence: number) => void;
  onPress: () => void;
  onEdit: () => void;
};

export function WordListItem({ label, meaning, result, showMeaning = true, highlightSequence = 0, onHighlightComplete, onPress, onEdit }: Props) {
  const [highlight] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!highlightSequence) return;
    const animation = Animated.sequence([
      Animated.timing(highlight, { toValue: 1, duration: 100, useNativeDriver: true }),
      Animated.delay(120),
      Animated.timing(highlight, { toValue: 0, duration: 550, useNativeDriver: true }),
    ]);
    animation.start(({ finished }) => { if (finished) onHighlightComplete?.(highlightSequence); });
    return () => { animation.stop(); highlight.setValue(0); };
  }, [highlightSequence, highlight, onHighlightComplete]);
  return (
    <ReanimatedSwipeable
      friction={1}
      rightThreshold={48}
      dragOffsetFromRight={-16}
      overshootLeft={false}
      overshootRight={false}
      childrenContainerStyle={styles.foreground}
      renderRightActions={(_progress, _translation, swipeable) => (
        <Pressable accessibilityRole="button" accessibilityLabel={`${label} 편집`}
          style={styles.editButton} onPress={() => { swipeable.close(); onEdit(); }}>
          <Text style={styles.editLabel}>편집</Text>
        </Pressable>
      )}
    >
      <Pressable accessibilityRole="button" onPress={onPress}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        accessibilityHint={result ? "누르면 뜻을 표시하거나 숨깁니다." : "누르면 카드를 봅니다. 왼쪽으로 밀면 편집 버튼이 나타납니다."}
        accessibilityActions={[{ name: "edit", label: "단어 편집" }]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === "edit") onEdit();
        }}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.pressed, { opacity: highlight }]} />
        {result ? <Text style={[styles.result, result === "unknown" && styles.unknown]}>{result === "unknown" ? "모름" : "앎"}</Text> : null}
        <Text style={styles.word}>{label}</Text>
        {showMeaning && meaning ? <Text style={styles.meaning} numberOfLines={result ? undefined : 2}>{meaning}</Text> : null}
      </Pressable>
    </ReanimatedSwipeable>
  );
}

const styles = StyleSheet.create({
  result: { minWidth: 30, color: Palette.success, fontSize: FontSizes.small, fontWeight: FontWeights.semibold },
  unknown: { color: Palette.error },
  foreground: { backgroundColor: Palette.background },
  row: { backgroundColor: Palette.background, minHeight: 48, paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two, flexDirection: "row", alignItems: "center", gap: Spacing.three,
    borderBottomWidth: 1, borderColor: Palette.gray10 },
  pressed: { backgroundColor: Palette.gray10 },
  word: { flex: 1, color: Palette.text, fontFamily: Fonts.sans, fontSize: FontSizes.title, fontWeight: FontWeights.regular },
  meaning: { flex: 1, textAlign: "right", color: Palette.gray60, fontFamily: Fonts.sans, fontSize: FontSizes.body, lineHeight: 22 },
  editButton: { width: 60, alignItems: "center", justifyContent: "center", backgroundColor: Palette.gray60 },
  editLabel: { color: Palette.white, fontFamily: Fonts.sans, fontSize: FontSizes.small, fontWeight: FontWeights.semibold },
});
