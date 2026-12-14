// Design tokens for this app. Light theme only. Colors follow the Navbharat logo green.
//
// The keys match the "color" block of /app/design_guidelines.json. Fill the
// values from that file (or from the user's brand colors). Keep every key; do
// not add a second theme or colors file; do not write color literals in
// components.
//
// How the names work: a plain key is a background, and its `on` partner is the
// text or icon color that sits on top of it. Always use them as a pair.
//   <View style={{ backgroundColor: colors.brandPrimary }}>
//     <Text style={{ color: colors.onBrandPrimary }}>Continue</Text>
//   </View>
//
// Styling a screen or component: build the sheet with makeStyles so colors
// and layout live together and follow the active scheme:
//   const useStyles = makeStyles((colors) => ({
//     card: { backgroundColor: colors.surfaceSecondary, padding: 16 },
//     title: { color: colors.onSurfaceSecondary, fontSize: 16 },
//   }));
//   function Screen() {
//     const styles = useStyles();
//     return <View style={styles.card}><Text style={styles.title}>Hi</Text></View>;
//   }
// For color props that are not styles (icon color, placeholderTextColor,
// ActivityIndicator) read useTheme().colors inside the component.
// Never call StyleSheet.create with color values at module level; it cannot
// follow the scheme.
//
// To support dark mode later: add `dark` to `themes` with every key filled.
// Nothing else changes; the device setting takes over automatically.
// Feel free to add as many new colors as you need to support the design guidelines.

import { useMemo } from "react";
import { Appearance, StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from "react-native";

export type ColorScheme = "light" | "dark";

const light = {
  // Surfaces
  surface: "#FFFFFF", // clean white canvas, like navbharatonline.com
  onSurface: "#1E2420", // main text
  surfaceSecondary: "#F5F7F2", // cards, rows, banners background
  onSurfaceSecondary: "#3C443E", // text on cards
  surfaceTertiary: "#ECEFE8", // inputs, chips, book cover placeholders
  onSurfaceTertiary: "#5D665F", // muted text on inputs and chips
  surfaceInverse: "#1E2420", // dark sections
  onSurfaceInverse: "#FFFFFF",
  muted: "#7A837C", // captions and placeholders

  // Brand: Navbharat logo green
  brand: "#8DC63F", // logo green (decorative: badges, highlights)
  onBrand: "#1E2A10",
  brandPrimary: "#3E7B1E", // buttons and active states (darker green so white text stays readable)
  onBrandPrimary: "#FFFFFF",
  brandSecondary: "#8DC63F", // logo green accent
  onBrandSecondary: "#1E2A10",
  brandTertiary: "#EEF6E4", // soft green wash
  onBrandTertiary: "#2F5E16",

  // Offers
  sale: "#D9480F", // discount badges
  onSale: "#FFFFFF",

  // Status
  success: "#2F7D3B",
  onSuccess: "#FFFFFF",
  warning: "#A66A21",
  onWarning: "#FFFFFF",
  error: "#C23B3B",
  onError: "#FFFFFF",
  info: "#3F6E8C",
  onInfo: "#FFFFFF",

  // Lines
  border: "#E3E7DF",
  borderStrong: "#B9C2B3",
  divider: "#ECEFE8",
};

export type ThemeColors = typeof light;

export const defaultScheme = "light" satisfies ColorScheme;

export const themes: { light: ThemeColors; dark?: ThemeColors } = { light };

// In-app theme toggle, only after `dark` exists in `themes`. Call
// setColorScheme("dark"), setColorScheme("light"), or setColorScheme(null) to
// follow the device. Every useTheme() consumer re-renders. Persisting the
// choice and re-applying it on launch is the toggle's job.
export function setColorScheme(scheme: ColorScheme | null) {
  // RN 0.86 re-reads the device scheme only for the literal "unspecified";
  // null would pin useColorScheme() to null and the app to light.
  Appearance.setColorScheme?.(scheme ?? "unspecified");
}

// Keep native surfaces (alerts, pickers, navigation chrome) on the schemes this
// app ships: light only forces light; once `dark` exists the device decides.
// Optional call because react-native-web does not implement it.
setColorScheme?.(themes.dark ? null : defaultScheme);

export function useTheme(): { scheme: ColorScheme; colors: ThemeColors } {
  const system = useColorScheme();
  const scheme: ColorScheme = (system === "light" || system === "dark") && themes[system] ? system : defaultScheme;
  return { scheme, colors: themes[scheme] ?? themes.light };
}

// Themed StyleSheet: returns a hook that builds the sheet from the active
// scheme's colors and memoizes it until the scheme changes.
type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

export function makeStyles<T extends NamedStyles<T> | NamedStyles<any>>(
  factory: (colors: ThemeColors) => T & NamedStyles<any>,
): () => T {
  return function useStyles(): T {
    const { colors } = useTheme();
    return useMemo(() => StyleSheet.create(factory(colors)), [colors]);
  };
}


