import { Fonts, FontSizes, Palette, Spacing, FontWeights } from "@/constants/theme";
import { PropsWithChildren, type ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type ScreenShellProps = PropsWithChildren<{
  title: string;
  subtitle?: string;
  headerLeft?: ReactNode;
  headerRight?: ReactNode;
  headerContent?: ReactNode;
  toolbar?: ReactNode;
  compact?: boolean;
  scrollable?: boolean;
}>;

export function ScreenShell({ title, subtitle, headerLeft, headerRight, headerContent, toolbar, compact = false, scrollable = true, children }: ScreenShellProps) {
  return (
    <SafeAreaView style={[styles.safeArea, compact && styles.compactSafeArea]}>
      <View style={[styles.container, compact && styles.compactContainer]}>
        <View style={[styles.header, compact && styles.compactHeader]}>
          {headerContent ?? (headerLeft || headerRight ? (
            <View style={styles.headerRow}>
              <View style={styles.headerSide}>{headerLeft}</View>
              <Text style={[styles.title, styles.centeredTitle]} numberOfLines={1}>
                {title}
              </Text>
              <View style={styles.headerSide}>{headerRight}</View>
            </View>
          ) : <Text style={styles.title}>{title}</Text>)}
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        {toolbar ? <View style={[styles.toolbar, compact && styles.compactToolbar]}>{toolbar}</View> : null}
        {scrollable ? <ScrollView
          style={styles.scroller}
          contentContainerStyle={[styles.content, compact && styles.compactContent]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {children}
        </ScrollView> : <View style={styles.scroller}>{children}</View>}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  compactSafeArea: { backgroundColor: Palette.background },
  compactContainer: { paddingHorizontal: Spacing.three, paddingTop: 0, paddingBottom: Spacing.two },
  compactHeader: { marginBottom: Spacing.two },
  compactToolbar: { marginBottom: Spacing.two },
  compactContent: { gap: 0, paddingBottom: Spacing.three },
  toolbar: { marginBottom: 16 },
  safeArea: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 0,
  },
  header: {
    marginBottom: 0,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
  },
  headerSide: {
    minWidth: 48,
  },
  centeredTitle: {
    flex: 1,
    textAlign: "center",
  },
  title: {
    textAlign: "center",
    color: Palette.text,
    fontFamily: Fonts.sans, fontSize: FontSizes.title,
    fontWeight: FontWeights.extraBold,
  },
  subtitle: {
    textAlign: "center",
    color: Palette.gray60,
    fontFamily: Fonts.sans, fontSize: FontSizes.body,
  },
  scroller: {
    flex: 1,
  },
  content: {
    gap: 12,
    paddingBottom: 12,
  },
});
