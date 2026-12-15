import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { router } from "expo-router";
import { Image, Linking, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, links } from "@/src/api";
import { AppHeader, Page, PAGE_PADDING } from "@/src/components/storefront";
import { makeStyles, useTheme } from "@/src/theme";

type IconName = keyof typeof Ionicons.glyphMap;

/** Opens a store page: in a sheet inside the phone app, in a new tab on the website. */
async function openPage(url: string) {
  if (Platform.OS === "web") { window.open(url, "_blank", "noopener"); return; }
  try { await WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET }); } catch { await Linking.openURL(url); }
}

function Row({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID?: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]} testID={testID}>
      <Ionicons name={icon} size={21} color={colors.brandPrimary} />
      <Text style={styles.rowText}>{label}</Text>
      <Ionicons name="chevron-forward" size={17} color={colors.muted} />
    </Pressable>
  );
}

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  // Store settings (backend/app_config.json): shows "Delete my account" once its page exists.
  const home = useQuery({ queryKey: ["home"], queryFn: api.home, staleTime: 120_000 });
  const deletionUrl = home.data?.accountDeletionUrl;
  const styles = useStyles();
  const { colors } = useTheme();

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppHeader title="Account" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Page>
          <View style={styles.card}>
            <Image source={require("@/assets/images/logo-wordmark.png")} style={styles.cardLogo} resizeMode="contain" accessibilityLabel="Navbharat Online" />
            <Text style={styles.cardTitle}>Welcome to Navbharat</Text>
            <Text style={styles.cardBody}>Sign in with your navbharatonline.com account to see your orders and saved addresses.</Text>
            <Pressable onPress={() => openPage(links.account)} style={({ pressed }) => [styles.primary, pressed && styles.pressed]} testID="account-sign-in">
              <Ionicons name="log-in-outline" size={19} color={colors.onBrandPrimary} />
              <Text style={styles.primaryText}>Sign in / Create account</Text>
            </Pressable>
            <Text style={styles.note}>Sign-in happens on Navbharat&apos;s secure Shopify page, the same one used on the website.</Text>
          </View>

          <Text style={styles.groupTitle}>Shopping</Text>
          <View style={styles.group}>
            <Row icon="receipt-outline" label="My orders" onPress={() => openPage(links.orders)} testID="account-orders" />
            <Row icon="bag-handle-outline" label="My bag" onPress={() => router.push("/cart")} />
            <Row icon="library-outline" label="My Books & wishlist" onPress={() => router.navigate("/my-books")} />
          </View>

          <Text style={styles.groupTitle}>Help & information</Text>
          <View style={styles.group}>
            <Row icon="call-outline" label="Contact us" onPress={() => openPage(links.contact)} />
            <Row icon="information-circle-outline" label="About Navbharat Sahitya Mandir" onPress={() => openPage(links.about)} />
            <Row icon="car-outline" label="Shipping policy" onPress={() => openPage(links.shipping)} />
            <Row icon="refresh-outline" label="Returns & refunds" onPress={() => openPage(links.refund)} />
            <Row icon="shield-checkmark-outline" label="Privacy policy" onPress={() => openPage(links.privacy)} />
            <Row icon="document-text-outline" label="Terms of service" onPress={() => openPage(links.terms)} />
          </View>

          {deletionUrl ? (
            <>
              <Text style={styles.groupTitle}>Your data</Text>
              <View style={styles.group}>
                <Row icon="trash-outline" label="Delete my account" onPress={() => openPage(deletionUrl)} testID="account-delete" />
              </View>
            </>
          ) : null}
          <Text style={styles.footer}>Navbharat Sahitya Mandir · Since 1967</Text>
        </Page>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.surface },
  content: { paddingBottom: 32 },
  card: { margin: PAGE_PADDING, borderRadius: 16, backgroundColor: colors.brandTertiary, padding: 20, alignItems: "center", gap: 10 },
  cardLogo: { width: 150, height: 80 },
  cardTitle: { color: colors.onSurface, fontSize: 20, fontWeight: "800" },
  cardBody: { color: colors.onSurfaceSecondary, fontSize: 14, lineHeight: 20, textAlign: "center" },
  primary: { marginTop: 4, alignSelf: "stretch", minHeight: 50, borderRadius: 10, backgroundColor: colors.brandPrimary, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  primaryText: { color: colors.onBrandPrimary, fontSize: 15, fontWeight: "800" },
  note: { color: colors.onSurfaceTertiary, fontSize: 12, textAlign: "center", lineHeight: 17 },
  groupTitle: { paddingHorizontal: PAGE_PADDING, paddingTop: 12, paddingBottom: 8, color: colors.muted, fontSize: 12, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase" },
  group: { marginHorizontal: PAGE_PADDING, borderWidth: 1, borderColor: colors.border, borderRadius: 12, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, minHeight: 52, borderBottomWidth: 1, borderBottomColor: colors.divider, backgroundColor: colors.surface },
  rowText: { flex: 1, color: colors.onSurface, fontSize: 14.5, fontWeight: "600" },
  pressed: { opacity: 0.75 },
  footer: { color: colors.muted, fontSize: 11, textAlign: "center", marginTop: 24 },
}));
