import { createWordView } from "@/lib/wordIndex";
import { Palette } from "@/constants/palette";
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
      title="??? ??"
      scrollable={false}
      headerLeft={
        <IconButton icon="back" accessibilityLabel="????" onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/");
        }} />
      }
    >
      {failed ? <Pressable style={styles.center} onPress={retry}>
        <Text>??? ???? ????. ?? ??</Text>
      </Pressable> : !languages ? <ActivityIndicator /> : !language ?
        <Text>?? ?? ??? ??? ???.</Text> : <>
          <View style={styles.row}>
            <Pressable accessibilityRole="button" accessibilityLabel="?? ??" disabled={!index} onPress={() => change(-1)} style={styles.arrow}>
              <Text style={[styles.symbol, !index && styles.dim]}>?</Text>
            </Pressable>
            <Text numberOfLines={1} style={styles.title}>{language.name}  ?  {index + 1} / {languages.length}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="?? ??" disabled={index === languages.length - 1} onPress={() => change(1)} style={styles.arrow}>
              <Text style={[styles.symbol, index === languages.length - 1 && styles.dim]}>?</Text>
            </Pressable>
          </View>
          <FolderTree key={language.id + ":" + reload} retry={() => setReload(n => n + 1)} id={language.id} change={change} />
        </>}
    </ScreenShell>
  );
}

function FolderTree({ id, change, retry }: { retry: () => void; id: string; change: (step: number) => void }) {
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
    return subscribeToWords(id, items => {
      const sorted = view(items);
      if (previous === sorted) return;
      previous = sorted;
      setWords(sorted.map(item => ({ text: item.word, time: time(item) })));
    }, () => setFailed(true));
  }, [id]));

  if (failed) return <Pressable style={styles.center} onPress={retry}>
    <Text>??? ???? ????. ?? ??</Text>
  </Pressable>;
  if (!words) return <ActivityIndicator style={styles.viewport} />;
  return <TreeCanvas words={words} onSwipe={async step => change(step)}
    dom={{ useExpoDOMWebView: false, style: styles.viewport }} />;
}

const styles = StyleSheet.create({
  viewport: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { flexShrink: 1, fontSize: 16, fontWeight: "600", color: Palette.main },
  arrow: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  symbol: { fontSize: 30, color: Palette.main },
  dim: { opacity: 0.2 },
});
