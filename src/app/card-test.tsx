import { CardExample } from "@/components/CardExample";
import { ScreenShell } from "@/components/ScreenShell";
import { WordListItem } from "@/components/WordListItem";
import { WordSortDropdown } from "@/components/WordSortDropdown";
import { IconButton } from "@/components/ui/IconButton";
import { Fonts, FontSizes, Palette, FontWeights } from "@/constants/theme";
import { completeCardTest, getTestCounts, selectTestWords } from "@/lib/cardTest";
import { getCachedWords, subscribeToWords, type WordItem } from "@/lib/languageStore";
import { sortWords, type WordSortOrder } from "@/lib/wordSort";
import { router, useLocalSearchParams, usePreventRemove, type Href } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Animated, FlatList, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSharedValue } from "react-native-reanimated";

export default function CardTestScreen() {
  const { languageId, count, selection } = useLocalSearchParams<{ languageId?: string; count?: string; selection?: string }>();
  const [words, setWords] = useState<WordItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [unknown, setUnknown] = useState<Set<string>>(() => new Set());
  const [showList, setShowList] = useState(false);
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const savingLock = useSharedValue(false);
  const [allowExit, setAllowExit] = useState(false);
  const exitAlertOpen = useRef(false);
  const [showMeanings, setShowMeanings] = useState(false);
  const [drag] = useState(() => new Animated.Value(0));
  const moving = useSharedValue(false);
  const width = useSharedValue(360);
  const [order, setOrder] = useState<WordSortOrder>("date");
  const [sortOpen, setSortOpen] = useState(false);
  const [randomIds, setRandomIds] = useState<string[]>([]);

  usePreventRemove(!saved && !allowExit && Boolean(words?.length), ({ repeat }) => {
    if (savingLock.get() || exitAlertOpen.current) return;
    const leave = () => {
      exitAlertOpen.current = false;
      setAllowExit(true);
      repeat();
    };
    if (Platform.OS === "web") {
      if (window.confirm("나가시겠습니까?\n완료하지 않은 테스트는 기록되지 않습니다.")) leave();
      else exitAlertOpen.current = false;
      return;
    }
    exitAlertOpen.current = true;
    Alert.alert("나가시겠습니까?", "완료하지 않은 테스트는 기록되지 않습니다.", [
      { text: "취소", style: "cancel", onPress: () => { exitAlertOpen.current = false; } },
      { text: "나가기", style: "destructive", onPress: leave },
    ], { cancelable: true, onDismiss: () => { exitAlertOpen.current = false; } });
  });

  useEffect(() => {
    if (!languageId) return;
    let initialized = false;
    let active = true;
    const initialize = async (items: WordItem[]) => {
      if (initialized) return;
      initialized = true;
      const size = [5, 10, 20, 50].includes(Number(count)) ? Number(count) : 5;
      const mode = selection === "newest" || selection === "oldest" || selection === "underHalf" ? selection : "random";
      try {
        const counts = mode === "underHalf" ? await getTestCounts(languageId) : undefined;
        if (active) setWords(selectTestWords(items, size, mode, counts));
      } catch {
        if (active) setError("테스트 횟수를 불러오지 못했어요. 목록에서 다시 시작해 주세요.");
      }
    };
    const cached = getCachedWords(languageId);
    if (cached) void initialize(cached);
    const stop = cached ? undefined : subscribeToWords(languageId, initialize, () => {
      if (!initialized) setError("단어를 불러오지 못했어요.");
    });
    return () => { active = false; stop?.(); };
  }, [languageId, count, selection]);

  const resultWords = useMemo(() => sortWords(words ?? [], { order, randomIds }), [words, order, randomIds]);
  const current = words?.[index];
  const exit = () => router.dismissTo(languageId ? `/languages/${encodeURIComponent(languageId)}` as Href : "/");

  async function finish() {
    if (!languageId || !words?.length || saved || savingLock.get()) return;
    savingLock.set(true);
    setSaving(true);
    setError(null);
    try {
      await completeCardTest(languageId, words.map(({ id }) => id));
      setSaved(true);
    } catch {
      setError("테스트 횟수를 저장하지 못했어요.");
    } finally {
      savingLock.set(false);
      setSaving(false);
    }
  }

  function answer(known: boolean) {
    if (!current || !words || moving.get() || showList) return;
    moving.set(true);
    Animated.timing(drag, {
      toValue: (known ? 1 : -1) * (width.get() + 50), duration: 160, useNativeDriver: false,
    }).start(({ finished }) => {
      drag.setValue(0);
      moving.set(false);
      if (!finished) return;
      if (!known) setUnknown(previous => new Set(previous).add(current.id));
      if (index + 1 === words.length) {
        setShowList(true);
        void finish();
      } else {
        setIndex(index + 1);
      }
    });
  }

  const swipe = Gesture.Pan().runOnJS(true).maxPointers(1)
    .activeOffsetX([-12, 12]).failOffsetY([-24, 24])
    .onUpdate(e => { if (!moving.get()) drag.setValue(e.translationX); })
    .onEnd(e => {
      const distance = Math.abs(e.translationX);
      if (distance > Math.abs(e.translationY) && (distance >= Math.min(90, width.get() * 0.24)
        || (distance >= 24 && Math.abs(e.velocityX) > 700 && e.velocityX * e.translationX > 0))) {
        answer(e.translationX > 0);
      }
    })
    .onFinalize(() => {
      if (!moving.get()) Animated.spring(drag, { toValue: 0, useNativeDriver: false }).start();
    });

  if (showList) return <ScreenShell compact scrollable={false}
    title="테스트 결과"
    headerLeft={<IconButton icon="back" accessibilityLabel="단어 목록으로" onPress={exit} disabled={saving} />}
    toolbar={<>
      <View style={styles.summary}>
        <Text style={styles.known}>아는 단어 {resultWords.length - unknown.size}</Text>
        <Text style={styles.unknown}>모르는 단어 {unknown.size}</Text>
        {saving && <ActivityIndicator accessibilityLabel="횟수 저장 중" />}
      </View>
      {error && <Pressable onPress={finish} style={styles.toggle}><Text style={styles.error}>{error} 다시 시도</Text></Pressable>}
      <View style={styles.toolbar}>
        <Pressable accessibilityRole="switch" accessibilityLabel="뜻 표시" accessibilityState={{ checked: showMeanings }}
          style={styles.toggle} onPress={() => { setShowMeanings(!showMeanings); setRevealed(new Set()); }}>
          <Text style={styles.toggleLabel}>{showMeanings ? "뜻 모두 숨기기" : "뜻 모두 보기"}</Text>
        </Pressable>
        <WordSortDropdown value={order} open={sortOpen} onOpenChange={setSortOpen} onChange={next => {
          setOrder(next);
          if (next === "random") setRandomIds(selectTestWords(resultWords, resultWords.length, "random").map(({ id }) => id));
        }} />
      </View>
    </>}>
    <FlatList nativeID="test-results" data={resultWords} keyExtractor={word => word.id}
      renderItem={({ item }) => <WordListItem label={item.word} meaning={item.meaning}
        result={unknown.has(item.id) ? "unknown" : "known"}
        showMeaning={showMeanings !== revealed.has(item.id)}
        onPress={() => setRevealed(previous => {
          const next = new Set(previous);
          if (next.has(item.id)) next.delete(item.id);
          else next.add(item.id);
          return next;
        })}
        onEdit={() => router.push({ pathname: "/[wordId]/edit", params: { wordId: item.id, languageId } } as Href)} />} />
  </ScreenShell>;

  return <ScreenShell scrollable={false}
    title={current ? `${index + 1} / ${words?.length}` : "카드 테스트"}
    headerLeft={<IconButton icon="back" accessibilityLabel="단어 목록으로" onPress={exit} />}>
    {!languageId || error ? <Text style={styles.error}>{error ?? "언어 목록에서 테스트를 시작해 주세요."}</Text>
      : !words ? <ActivityIndicator />
      : !current ? <Text style={styles.hint}>{selection === "underHalf" ? "진행도 50% 미만인 단어가 없어요." : "테스트할 단어가 없어요."}</Text>
      : <>
        <View style={styles.viewport} onLayout={e => { width.set(e.nativeEvent.layout.width); }}>
          <GestureDetector touchAction="pan-y" gesture={swipe}>
            <Animated.View style={[styles.card, {
              transform: [{ translateX: drag }, { rotate: drag.interpolate({
                inputRange: [-160, 160], outputRange: ["-7deg", "7deg"], extrapolate: "clamp",
              }) }],
              borderColor: drag.interpolate({ inputRange: [-60, 0, 60], outputRange: [Palette.destructive, Palette.gray50, Palette.main], extrapolate: "clamp" }),
            }]}>
              <Text adjustsFontSizeToFit numberOfLines={4} style={styles.word}>{current.word}</Text>
              <Text style={styles.hint}>좌우로 스와이프</Text>
              <CardExample key={current.id} languageId={languageId} word={current.word} exampleOnly />
            </Animated.View>
          </GestureDetector>
        </View>
        <View style={styles.choices}>
          <Pressable accessibilityRole="button" style={styles.choice} onPress={() => answer(false)}>
            <Text style={styles.unknown}>←  모르는 단어</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={styles.choice} onPress={() => answer(true)}>
            <Text style={styles.known}>아는 단어  →</Text>
          </Pressable>
        </View>
      </>}
  </ScreenShell>;
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  toggle: { minHeight: 44, paddingHorizontal: 8, justifyContent: "center" },
  toggleLabel: { fontSize: FontSizes.body, color: Palette.gray60 },
  viewport: { flex: 1, paddingVertical: 12, overflow: "hidden" },
  card: { flex: 1, marginHorizontal: 12, borderRadius: 12, borderWidth: 1, padding: 18, alignItems: "center", justifyContent: "center",
    backgroundColor: Palette.background, boxShadow: "2px 2px 4px rgba(0,0,0,0.1)" },
  word: { fontFamily: Fonts.word, fontSize: FontSizes.hero, color: Palette.text, textAlign: "center" },
  hint: { marginTop: 18, color: Palette.gray60, fontSize: FontSizes.small, textAlign: "center" },
  summary: { flexDirection: "row", justifyContent: "center", gap: 28, paddingVertical: 12 },
  choices: { flexDirection: "row", paddingBottom: 20 },
  choice: { flex: 1, minHeight: 54, justifyContent: "center", alignItems: "center" },
  known: { color: Palette.main, fontWeight: FontWeights.bold, fontSize: FontSizes.body },
  unknown: { color: Palette.error, fontWeight: FontWeights.bold, fontSize: FontSizes.body },
  error: { color: Palette.error, fontSize: FontSizes.small, padding: 12 },
});
