import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, getBookshelf, getWishlistHandles, Product, setShelfStatus, ShelfEntry, shelfLabels, ShelfStatus, toggleWishlist } from "@/src/api";
import { AppHeader, EmptyState, Page, PAGE_PADDING, ProductGrid } from "@/src/components/storefront";
import { makeStyles, useTheme } from "@/src/theme";

type Tab = "wishlist" | ShelfStatus;
const TABS: { key: Tab; label: string }[] = [
  { key: "wishlist", label: "Wishlist" },
  { key: "want", label: shelfLabels.want },
  { key: "reading", label: shelfLabels.reading },
  { key: "read", label: shelfLabels.read },
];

export default function MyBooksScreen() {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const [tab, setTab] = useState<Tab>("wishlist");
  const [wishlist, setWishlist] = useState<Product[]>([]);
  const [shelf, setShelf] = useState<Record<string, ShelfEntry>>({});
  const [loading, setLoading] = useState(true);

  // Reload every time the tab is opened, so changes made on a book page show up.
  useFocusEffect(useCallback(() => {
    let active = true;
    getBookshelf().then((value) => { if (active) setShelf(value); });
    getWishlistHandles()
      .then((handles) => Promise.all(handles.map((handle) => api.product(handle).catch(() => null))))
      .then((items) => { if (active) setWishlist(items.filter(Boolean) as Product[]); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []));

  const entries = Object.values(shelf).filter((entry) => entry.status === tab).sort((a, b) => b.updatedAt - a.updatedAt);
  const counts: Record<Tab, number> = {
    wishlist: wishlist.length,
    want: Object.values(shelf).filter((e) => e.status === "want").length,
    reading: Object.values(shelf).filter((e) => e.status === "reading").length,
    read: Object.values(shelf).filter((e) => e.status === "read").length,
  };

  const move = async (entry: ShelfEntry, status: ShelfStatus | null) => {
    setShelf(await setShelfStatus({ handle: entry.handle, title: entry.title, vendor: entry.vendor, author: entry.author, image: { src: entry.image } }, status));
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppHeader title="My Books" />
      <Page>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {TABS.map((item) => (
            <Pressable key={item.key} onPress={() => setTab(item.key)} style={[styles.tab, tab === item.key && styles.tabActive]} testID={`mybooks-${item.key}`}>
              <Text style={[styles.tabText, tab === item.key && styles.tabTextActive]}>{item.label}</Text>
              {counts[item.key] ? <View style={[styles.count, tab === item.key && styles.countActive]}><Text style={[styles.countText, tab === item.key && styles.countTextActive]}>{counts[item.key]}</Text></View> : null}
            </Pressable>
          ))}
        </ScrollView>
      </Page>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Page>
          {tab === "wishlist" ? (
            loading ? <ActivityIndicator color={colors.brandPrimary} size="large" style={styles.loader} /> :
            wishlist.length ? (
              <View style={styles.wishlist}>
                <ProductGrid products={wishlist} />
                <Pressable onPress={async () => { for (const p of wishlist) await toggleWishlist(p.handle); setWishlist([]); }} style={styles.clearAll}>
                  <Text style={styles.clearAllText}>Clear wishlist</Text>
                </Pressable>
              </View>
            ) : <EmptyState icon="heart-outline" title="Your wishlist is empty" body="Tap the heart on any book to save it here for later." action="Browse books" onPress={() => router.navigate("/")} />
          ) : entries.length ? (
            <View style={styles.list}>
              {entries.map((entry) => (
                <View key={entry.handle} style={styles.row}>
                  <Pressable onPress={() => router.push(`/product/${entry.handle}`)} style={styles.rowMain}>
                    <View style={styles.thumb}>{entry.image ? <Image source={{ uri: entry.image }} style={styles.thumbImage} /> : <Ionicons name="book-outline" size={24} color={colors.borderStrong} />}</View>
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle} numberOfLines={2}>{entry.title}</Text>
                      <Text style={styles.rowAuthor} numberOfLines={1}>{entry.author || entry.vendor}</Text>
                    </View>
                  </Pressable>
                  <View style={styles.moveRow}>
                    {(["want", "reading", "read"] as ShelfStatus[]).filter((s) => s !== entry.status).map((s) => (
                      <Pressable key={s} onPress={() => move(entry, s)} style={styles.moveChip}><Text style={styles.moveText}>Move to {shelfLabels[s]}</Text></Pressable>
                    ))}
                    <Pressable onPress={() => move(entry, null)} style={styles.remove} accessibilityLabel="Remove from My Books"><Ionicons name="trash-outline" size={17} color={colors.error} /></Pressable>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <EmptyState icon="library-outline" title={`Nothing in “${shelfLabels[tab]}” yet`} body="Open any book and choose Want to read, Reading or Read to keep track of your reading." action="Find a book" onPress={() => router.navigate("/")} />
          )}
        </Page>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.surface },
  tabs: { paddingHorizontal: PAGE_PADDING, paddingVertical: 12, gap: 8 },
  tab: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: colors.border, borderRadius: 18, paddingHorizontal: 14, minHeight: 36 },
  tabActive: { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary },
  tabText: { color: colors.onSurfaceSecondary, fontSize: 13, fontWeight: "700" },
  tabTextActive: { color: colors.onBrandPrimary },
  count: { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.surfaceTertiary, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 },
  countActive: { backgroundColor: colors.onBrandPrimary },
  countText: { color: colors.onSurfaceTertiary, fontSize: 11, fontWeight: "800" },
  countTextActive: { color: colors.brandPrimary },
  content: { paddingBottom: 32 },
  loader: { marginVertical: 80 },
  wishlist: { paddingTop: 4 },
  clearAll: { alignSelf: "center", marginTop: 20, minHeight: 40, justifyContent: "center" },
  clearAllText: { color: colors.error, fontSize: 13, fontWeight: "700" },
  list: { paddingHorizontal: PAGE_PADDING, gap: 12, paddingTop: 4 },
  row: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, gap: 10 },
  rowMain: { flexDirection: "row", gap: 12 },
  thumb: { width: 56, height: 80, borderRadius: 6, backgroundColor: colors.surfaceTertiary, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  thumbImage: { width: "100%", height: "100%" },
  rowText: { flex: 1, justifyContent: "center", gap: 3 },
  rowTitle: { color: colors.onSurface, fontSize: 15, fontWeight: "700", lineHeight: 20 },
  rowAuthor: { color: colors.muted, fontSize: 12.5 },
  moveRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
  moveChip: { borderRadius: 16, backgroundColor: colors.brandTertiary, paddingHorizontal: 12, minHeight: 32, justifyContent: "center" },
  moveText: { color: colors.onBrandTertiary, fontSize: 12, fontWeight: "700" },
  remove: { marginLeft: "auto", width: 36, height: 36, alignItems: "center", justifyContent: "center" },
}));
