import { subscribeToTestCounts } from "@/lib/cardTest";
import { createWordView } from "@/lib/wordIndex";
import { FontSizes, Palette, FontWeights } from "@/constants/theme";
import type { TreeWord } from "@/components/wordTreeModel";
import TreeCanvas from "@/components/TreeCanvas";
import { ScreenShell } from "@/components/ScreenShell";
import { IconButton } from "@/components/ui/IconButton";
import { getLanguages, subscribeToWords, type LanguageFolder, type WordItem } from "@/lib/languageStore";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

export default function LanguageTreeScreen() {
  const [attempt, setAttempt] = useState(0);
  return <TreePage key={attempt} retry={() => setAttempt(n => n + 1)} />;
}

function TreePage({ retry }: { retry: () => void }) {
  const [languages, setLanguages] = useState<LanguageFolder[]>();
  const [current, setCurrent] = useState("");
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const index = Math.max(0, languages?.findIndex(item => item.id === current) ?? 0);
  const language = languages?.[index];

  useFocusEffect(useCallback(() => {
    let active = true;
    setFailed(false);
    getLanguages().then(items => {
      if (active) setLanguages(items);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, []));

  function change(step: number) {
    const next = languages?.[index + step];
    if (next) setCurrent(next.id);
  }

  return (
    <ScreenShell
      title="언어의 나무"
      scrollable={false}
      headerLeft={
        <IconButton icon="back" accessibilityLabel="뒤로가기" onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/");
        }} />
      }
    >
      {failed ? <Pressable style={styles.center} onPress={retry}>
        <Text>언어를 불러오지 못했어요. 다시 시도</Text>
      </Pressable> : !languages ? <ActivityIndicator /> : !language ?
        <Text>먼저 언어 폴더를 만들어 주세요.</Text> : <>
          <View style={styles.treeArea}>
            <FolderTree key={language.id + ":" + reload} retry={() => setReload(n => n + 1)} id={language.id} change={change} />
          </View>
          <View style={styles.row}>
            <Pressable accessibilityRole="button" accessibilityLabel="이전 언어" disabled={!index} onPress={() => change(-1)} style={styles.arrow}>
              <Text style={[styles.symbol, !index && styles.dim]}>‹</Text>
            </Pressable>
            <Text numberOfLines={1} style={styles.title}>{language.name}  ·  {index + 1} / {languages.length}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="다음 언어" disabled={index === languages.length - 1} onPress={() => change(1)} style={styles.arrow}>
              <Text style={[styles.symbol, index === languages.length - 1 && styles.dim]}>›</Text>
            </Pressable>
          </View>
        </>}
    </ScreenShell>
  );
}

function FolderTree({ id, change, retry }: { retry: () => void; id: string; change: (step: number) => void }) {
  const [counts, setCounts] = useState<[string, number][] | null>(null);
  const [countError, setCountError] = useState(false);
  const [words, setWords] = useState<TreeWord[]>();
  const [failed, setFailed] = useState(false);
  useFocusEffect(useCallback(() => {
    setFailed(false);
    const time = (item: WordItem) => item.createdAt ?? item.savedAt ?? null;
    const view = createWordView(
      (a, b) => (time(a) ?? -Infinity) - (time(b) ?? -Infinity) || a.id.localeCompare(b.id),
      ({ before, after }) => !before || !after || before.word !== after.word || time(before) !== time(after),
    );
    let previous: WordItem[] | undefined;
    const stopCounts = subscribeToTestCounts(id, next => {
      setCountError(false);
      setCounts(Array.from(next));
    }, () => setCountError(true));
    const stopWords = subscribeToWords(id, items => {
      const sorted = view(items);
      if (previous === sorted) return;
      previous = sorted;
      setWords(sorted.map(item => ({ id: item.id, text: item.word, time: time(item) })));
    }, () => setFailed(true));
    return () => { stopWords(); stopCounts(); };
  }, [id]));

  if (failed) return <Pressable style={styles.center} onPress={retry}>
    <Text>단어를 불러오지 못했어요. 다시 시도</Text>
  </Pressable>;
  if (!words) return <ActivityIndicator style={styles.viewport} />;
  return <>
    {countError ? <Text>테스트 횟수를 불러오지 못했어요.</Text> : null}
    <TreeCanvas words={words} counts={countError ? null : counts}
    onWord={async wordId => router.push({ pathname: "/[wordId]", params: { wordId, languageId: id, fromTree: "1" } })} onSwipe={async step => change(step)}
    dom={{ useExpoDOMWebView: false, style: styles.viewport }} />
  </>;
}

const styles = StyleSheet.create({
  // The web canvas is absolutely positioned and needs its own layout space.
  treeArea: { flex: 1, minHeight: 0, position: "relative", overflow: "hidden" },
  viewport: { flex: 1 },
  row: { paddingVertical: 6, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, textAlign: "center", fontSize: FontSizes.detail, fontWeight: FontWeights.semibold, color: Palette.main },
  arrow: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  symbol: { fontSize: FontSizes.meaning, color: Palette.main },
  dim: { opacity: 0.2 },
});
