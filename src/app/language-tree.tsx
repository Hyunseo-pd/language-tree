import TreeCanvas from "@/components/TreeCanvas";
import { ScreenShell } from "@/components/ScreenShell";
import { IconButton } from "@/components/ui/IconButton";
import { router } from "expo-router";
import { StyleSheet } from "react-native";

export default function LanguageTreeScreen() {
  return (
    <ScreenShell
      title="언어의 나무"
      scrollable={false}
      headerLeft={
        <IconButton
          icon="back"
          accessibilityLabel="뒤로가기"
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace("/");
          }}
        />
      }
    >
      <TreeCanvas dom={{ useExpoDOMWebView: false, style: styles.viewport }} />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  viewport: { flex: 1 },
});
