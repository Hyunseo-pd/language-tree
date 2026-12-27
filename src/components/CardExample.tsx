import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Fonts, FontSizes, FontWeights, Palette } from "@/constants/theme";
import { getLanguageName } from "@/lib/languageStore";

type Props = { languageId: string; word: string; hidden: boolean; disabled: boolean };

export function CardExample({ languageId, word, hidden, disabled }: Props) {
  const [example, setExample] = useState("");
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => { pending.current?.abort(); }, []);

  async function generate() {
    if (pending.current || disabled) return;
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setFailed(false);
    try {
      const language = await getLanguageName(languageId);
      if (!language) throw new Error("Missing language");
      if (controller.signal.aborted) return;
      const response = await fetch("/api/generate-example", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, word }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Generation failed");
      const data = await response.json();
      if (!data.example) throw new Error("Empty example");
      setExample(data.example);
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  if (hidden) return null;
  return <View style={styles.area} pointerEvents="box-none">
    {example ? (
      <ScrollView style={styles.scroll} contentContainerStyle={styles.center} nestedScrollEnabled>
        <Text accessibilityLiveRegion="polite" style={styles.example}>{example}</Text>
      </ScrollView>
    ) : (
      <Pressable accessibilityRole="button" disabled={loading || disabled} onPress={generate} style={styles.button}>
        <Text style={styles.label}>{loading ? "생성 중…" : failed ? "생성 실패 · 다시 시도" : "예문 생성하기"}</Text>
      </Pressable>
    )}
  </View>;
}

const styles = StyleSheet.create({
  area: { position: "absolute", top: "65%", bottom: "12%", left: 18, right: 18, justifyContent: "center", alignItems: "center" },
  button: { minHeight: 44, justifyContent: "center" },
  label: { fontFamily: Fonts.sans, fontSize: FontSizes.body, fontWeight: FontWeights.bold, color: Palette.main,
    paddingHorizontal: 8, paddingBottom: 4, borderBottomColor: Palette.main, borderBottomWidth: 1 },
  scroll: { width: "100%" },
  center: { flexGrow: 1, justifyContent: "center" },
  example: { fontFamily: Fonts.sans, fontSize: FontSizes.body, lineHeight: 24, textAlign: "center", color: Palette.main },
});