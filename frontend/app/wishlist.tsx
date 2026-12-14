import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, getWishlistHandles, Product, toggleWishlist } from "@/src/api";
import { Header, ProductCard } from "@/src/components/storefront";
import { makeStyles, useTheme } from "@/src/theme";

export default function WishlistScreen() {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  useFocusEffect(useCallback(() => { let active = true; setLoading(true); getWishlistHandles().then((handles) => Promise.all(handles.map((handle) => api.product(handle).catch(() => null)))).then((items) => { if (active) setProducts(items.filter(Boolean) as Product[]); }).finally(() => active && setLoading(false)); return () => { active = false; }; }, []));
  return <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}><ScrollView contentContainerStyle={styles.content}><Header title="Wishlist" />{loading ? <ActivityIndicator color={colors.brandPrimary} size="large" style={styles.loader} /> : products.length ? <View style={styles.grid}>{products.map((product) => <View key={product.id}><ProductCard product={product} /><Pressable onPress={async () => { await toggleWishlist(product.handle); setProducts((current) => current.filter((item) => item.handle !== product.handle)); }} style={styles.remove}><Ionicons name="heart" size={15} color={colors.error} /><Text style={styles.removeText}>Remove from wishlist</Text></Pressable></View>)}</View> : <View style={styles.empty}><Ionicons name="heart-outline" size={45} color={colors.brandPrimary} /><Text style={styles.emptyTitle}>Keep your next reads close</Text><Text style={styles.emptyText}>Tap the heart on any book to save it here.</Text><Pressable onPress={() => router.push("/products")} style={styles.primaryButton}><Text style={styles.primaryButtonText}>Find a book</Text></Pressable></View>}</ScrollView></View>;
}

const useStyles = makeStyles((colors) => ({ root: { flex: 1, backgroundColor: colors.surface }, content: { paddingBottom: 36, gap: 20 }, loader: { marginVertical: 80 }, grid: { paddingHorizontal: 20, flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 26 }, remove: { minHeight: 40, flexDirection: "row", alignItems: "center", gap: 5 }, removeText: { color: colors.error, fontSize: 11, fontWeight: "700" }, empty: { alignItems: "center", padding: 60, gap: 9 }, emptyTitle: { color: colors.onSurface, fontSize: 21, fontWeight: "800", textAlign: "center" }, emptyText: { color: colors.muted, textAlign: "center", fontSize: 14 }, primaryButton: { marginTop: 10, minHeight: 48, borderRadius: 24, backgroundColor: colors.brandPrimary, paddingHorizontal: 22, justifyContent: "center" }, primaryButtonText: { color: colors.onBrandPrimary, fontSize: 14, fontWeight: "800" } }));