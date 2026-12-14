import { useInfiniteQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, Product } from "@/src/api";
import { AppHeader, EmptyState, Page, PAGE_PADDING, ProductGrid } from "@/src/components/storefront";
import { makeStyles, useTheme } from "@/src/theme";

const SORTS = [
  { key: "featured", label: "Featured" },
  { key: "popular", label: "Popular" },
  { key: "newest", label: "Newest" },
  { key: "price", label: "Price: low to high" },
  { key: "title", label: "A–Z" },
];

/** One collection (or all books), with sorting and "Load more". */
export default function ProductsScreen() {
  const params = useLocalSearchParams<{ collection?: string; sort?: string }>();
  const collection = String(params.collection ?? "");
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const [sort, setSort] = useState(String(params.sort ?? (collection ? "featured" : "newest")));
  const sorts = collection ? SORTS : SORTS.filter((item) => item.key !== "featured");

  const list = useInfiniteQuery({
    queryKey: ["products", collection, sort],
    queryFn: ({ pageParam }) => api.products("", sort, collection, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.pageInfo?.hasNextPage ? last.pageInfo.endCursor : undefined),
    staleTime: 120_000,
  });
  const products: Product[] = list.data?.pages.flatMap((page) => page.products) ?? [];
  const title = list.data?.pages[0]?.collection?.title ?? (collection ? "" : "All books");

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppHeader back title={title || "Books"} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Page>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sortRow}>
            {sorts.map((item) => (
              <Pressable key={item.key} onPress={() => setSort(item.key)} style={[styles.chip, sort === item.key && styles.chipActive]} testID={`sort-${item.key}`}>
                <Text style={[styles.chipText, sort === item.key && styles.chipTextActive]}>{item.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
          {list.isLoading ? <ActivityIndicator color={colors.brandPrimary} size="large" style={styles.loader} /> : null}
          {list.isError ? <EmptyState icon="cloud-offline-outline" title="Couldn't load books" body={list.error.message} action="Try again" onPress={() => list.refetch()} /> : null}
          {list.data && !products.length ? <EmptyState icon="book-outline" title="No books here yet" body="Please check back soon." /> : null}
          {products.length ? <ProductGrid products={products} /> : null}
          {list.hasNextPage ? (
            <Pressable onPress={() => list.fetchNextPage()} disabled={list.isFetchingNextPage} style={styles.more} testID="load-more">
              {list.isFetchingNextPage ? <ActivityIndicator color={colors.brandPrimary} /> : <Text style={styles.moreText}>Load more books</Text>}
            </Pressable>
          ) : null}
        </Page>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.surface },
  content: { paddingBottom: 32 },
  sortRow: { paddingHorizontal: PAGE_PADDING, paddingVertical: 12, gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, minHeight: 36, borderRadius: 18, justifyContent: "center" },
  chipActive: { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary },
  chipText: { color: colors.onSurfaceSecondary, fontSize: 12.5, fontWeight: "700" },
  chipTextActive: { color: colors.onBrandPrimary },
  loader: { marginVertical: 80 },
  more: { marginHorizontal: PAGE_PADDING, marginTop: 24, minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: colors.brandPrimary, alignItems: "center", justifyContent: "center" },
  moreText: { color: colors.brandPrimary, fontSize: 14, fontWeight: "800" },
}));
