import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, Product } from "@/src/api";
import { Header, ProductCard } from "@/src/components/storefront";
import { makeStyles, useTheme } from "@/src/theme";

export default function ProductsScreen() {
  const params = useLocalSearchParams<{ search?: string; sort?: string; collection?: string }>();
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const [search, setSearch] = useState(String(params.search ?? ""));
  const [collection, setCollection] = useState(String(params.collection ?? ""));
  const [collectionTitle, setCollectionTitle] = useState("");
  const [sort, setSort] = useState(String(params.sort ?? (params.collection ? "featured" : "newest")));
  // Typing a search looks across all books, so it leaves the collection.
  const onSearch = (value: string) => { setSearch(value); if (value) { setCollection(""); if (sort === "featured") setSort("newest"); } };
  const clearCollection = () => { setCollection(""); if (sort === "featured") setSort("newest"); };
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    // Wait until typing pauses, and ignore replies to older searches.
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError("");
      api.products(search, sort, collection)
        .then((data) => { if (active) { setProducts(data.products); setCollectionTitle(data.collection?.title ?? ""); } })
        .catch((err) => { if (active) setError(err.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [search, sort, collection]);

  return <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}><ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}><Header title={collection && collectionTitle ? collectionTitle : "Browse books"} onSearch={onSearch} /><View style={styles.filters}><View style={styles.filterSearch}><Ionicons name="search-outline" size={18} color={colors.muted} /><TextInput value={search} onChangeText={onSearch} placeholder="Search title, author, ISBN" placeholderTextColor={colors.muted} style={styles.input} /></View>{collection ? <Pressable testID="clear-collection" onPress={clearCollection} style={styles.collectionChip}><Text style={styles.collectionChipText}>{collectionTitle || "Collection"}</Text><Ionicons name="close" size={15} color={colors.onBrandPrimary} /></Pressable> : null}<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sortRow}>{[...(collection ? [{ key: "featured", label: "Featured" }] : []), { key: "newest", label: "Newest" }, { key: "popular", label: "Popular" }, { key: "price", label: "Price: low to high" }, { key: "title", label: "A–Z" }].map((item) => <Pressable key={item.key} onPress={() => setSort(item.key)} style={[styles.chip, sort === item.key && styles.activeChip]}><Text style={[styles.chipText, sort === item.key && styles.activeChipText]}>{item.label}</Text></Pressable>)}</ScrollView></View><View style={styles.resultsHeader}><Text style={styles.resultsTitle}>{search ? `Results for “${search}”` : collection ? (collectionTitle || "Collection") : "All books"}</Text><Text style={styles.resultsMeta}>{products.length} titles</Text></View>{loading ? <ActivityIndicator color={colors.brandPrimary} size="large" style={styles.loader} /> : error ? <View style={styles.error}><Text style={styles.errorText}>{error}</Text></View> : <View style={styles.grid}>{products.map((product) => <ProductCard key={product.id} product={product} />)}</View>}{!loading && !products.length && !error ? <View style={styles.empty}><Ionicons name="book-outline" size={36} color={colors.brandPrimary} /><Text style={styles.emptyTitle}>No books found</Text><Text style={styles.emptyText}>Try a different title, author, or collection.</Text></View> : null}<Pressable onPress={() => router.push("/")} style={styles.back}><Ionicons name="arrow-back" size={16} color={colors.brandPrimary} /><Text style={styles.backText}>Back to home</Text></Pressable></ScrollView></View>;
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.surface }, content: { paddingBottom: 32, gap: 18 }, filters: { paddingHorizontal: 20, gap: 12 }, filterSearch: { height: 48, borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSecondary, flexDirection: "row", alignItems: "center", paddingHorizontal: 15, gap: 8 }, input: { flex: 1, color: colors.onSurface, fontSize: 14 }, sortRow: { gap: 8 }, collectionChip: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.brandPrimary, borderRadius: 16, paddingHorizontal: 13, minHeight: 34 }, collectionChipText: { color: colors.onBrandPrimary, fontSize: 12, fontWeight: "800" }, chip: { borderWidth: 1, borderColor: colors.border, paddingHorizontal: 15, minHeight: 38, borderRadius: 19, justifyContent: "center" }, activeChip: { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary }, chipText: { color: colors.onSurfaceSecondary, fontSize: 12, fontWeight: "700" }, activeChipText: { color: colors.onBrandPrimary }, resultsHeader: { paddingHorizontal: 20, flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }, resultsTitle: { color: colors.onSurface, fontSize: 18, fontWeight: "800", flex: 1 }, resultsMeta: { color: colors.muted, fontSize: 12 }, grid: { paddingHorizontal: 20, flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 26 }, loader: { marginVertical: 60 }, error: { margin: 20, padding: 16, backgroundColor: colors.surfaceSecondary, borderRadius: 15 }, errorText: { color: colors.error }, empty: { alignItems: "center", padding: 50, gap: 8 }, emptyTitle: { color: colors.onSurface, fontSize: 18, fontWeight: "800" }, emptyText: { color: colors.muted, fontSize: 13 }, back: { alignSelf: "center", minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6 }, backText: { color: colors.brandPrimary, fontSize: 13, fontWeight: "800" },
}));