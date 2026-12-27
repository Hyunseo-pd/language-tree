import { Fonts, FontSizes, FontWeights, Palette } from "@/constants/theme";
import { getLanguageName } from "@/lib/languageStore";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

type Action = "generate" | "translate";

type Props = { languageId: string; word: string; hidden?: boolean; disabled?: boolean; exampleOnly?: boolean };

export function CardExample({ languageId, word, hidden, disabled, exampleOnly }: Props) {
  const [example, setExample] = useState("");
  const [translation, setTranslation] = useState("");
  const [loading, setLoading] = useState<Action | null>(null);
  const [failed, setFailed] = useState<Action | null>(null);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => { pending.current?.abort(); }, []);

  async function request(action: Action) {
    const translate = action === "translate";
    if (pending.current || disabled || (translate && (!example || exampleOnly))) return;
    const controller = new AbortController();
    pending.current = controller;
    setLoading(action);
    setFailed(null);
    try {
      const language = translate ? undefined : await getLanguageName(languageId);
      if (!translate && !language) throw new Error("Missing language");
      if (controller.signal.aborted) return;
      const response = await fetch("/api/generate-example", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(translate ? { action: "translate", example } : { language, word }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Generation failed");
      const data = await response.json();
      const text = translate ? data.translation : data.example;
      if (!text) throw new Error("Empty response");
      if (translate) setTranslation(text);
      else {
        setExample(text);
        setTranslation("");
      }
    } catch {
      if (!controller.signal.aborted) setFailed(action);
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setLoading(null);
    }
  }

  if (hidden) return null;
  const busy = !!loading || disabled;
  return <View style={styles.area} pointerEvents="box-none">
    <Pressable accessibilityRole="button" disabled={busy} onPress={() => request("generate")} style={styles.button}>
      <Text style={styles.label}>
        {loading === "generate" ? "생성 중…" : failed === "generate" ? "생성 실패 · 다시 시도" : example ? "다시 생성" : "예문 생성하기"}
      </Text>
    </Pressable>
    {!!example && <>
      <ScrollView key={example} style={styles.scroll} contentContainerStyle={styles.center} nestedScrollEnabled>
        <Text accessibilityLiveRegion="polite" style={styles.example}>{example}</Text>
      </ScrollView>
      {!exampleOnly && <View style={styles.meaning}>
        {translation ? (
          <ScrollView style={styles.scroll} contentContainerStyle={styles.center} nestedScrollEnabled>
            <Text accessibilityLiveRegion="polite" style={styles.translation}>{translation}</Text>
          </ScrollView>
        ) : (
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => request("translate")} style={styles.button}>
            <Text style={styles.reveal}>{loading === "translate" ? "번역 중…" : failed === "translate" ? "번역 실패 · 다시 시도" : "뜻 보기"}</Text>
          </Pressable>
        )}
      </View>}
    </>}
  </View>;
}

const styles = StyleSheet.create({
  area: { position: "absolute", top: "64%", bottom: "12%", left: 18, right: 18 },
  button: { alignSelf: "center", flexShrink: 0, paddingHorizontal: 12, minHeight: 44, justifyContent: "center" },
  label: { fontFamily: Fonts.sans, fontSize: FontSizes.body, fontWeight: FontWeights.bold, color: Palette.main,
    paddingHorizontal: 8, paddingBottom: 4, borderBottomColor: Palette.main, borderBottomWidth: 1 },
  reveal: { fontFamily: Fonts.sans, fontSize: FontSizes.small, color: Palette.gray60, textAlign: "center", textDecorationLine: "underline" },
  translation: { fontFamily: Fonts.sans, fontSize: FontSizes.small, color: Palette.gray60, lineHeight: 21, textAlign: "center" },
  meaning: { height: "32%", minHeight: 44, justifyContent: "center" },
  scroll: { flex: 1, minHeight: 0, width: "100%" },
  center: { flexGrow: 1, justifyContent: "center" },
  example: { fontFamily: Fonts.sans, fontSize: FontSizes.body, lineHeight: 24, textAlign: "center", color: Palette.main },
});