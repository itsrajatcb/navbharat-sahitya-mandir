import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View, type TextInputInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { addRecentSearch, api, clearRecentSearches, getRecentSearches } from "@/src/api";
import { EmptyState, Page, PAGE_PADDING, ProductGrid } from "@/src/components/storefront";
import { makeStyles, useTheme } from "@/src/theme";

export default function SearchScreen() {
  const params = useLocalSearchParams<{ q?: string }>();
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const [text, setText] = useState(String(params.q ?? ""));
  const [term, setTerm] = useState(String(params.q ?? ""));
  const [recent, setRecent] = useState<string[]>([]);
  const input = useRef<TextInputInstance>(null);
  const categories = useQuery({ queryKey: ["categories"], queryFn: api.categories, staleTime: 300_000 });

  useEffect(() => { getRecentSearches().then(setRecent); }, []);
  // A banner or link can open this tab with a search already filled in.
  const [seenQuery, setSeenQuery] = useState(params.q);
  if (params.q !== seenQuery) {
    setSeenQuery(params.q);
    if (params.q) { setText(String(params.q)); setTerm(String(params.q)); }
  }
  // Search after typing pauses.
  useEffect(() => { const timer = setTimeout(() => setTerm(text.trim()), 400); return () => clearTimeout(timer); }, [text]);

  const results = useQuery({ queryKey: ["search", term], queryFn: () => api.products(term, "popular"), enabled: term.length > 1, staleTime: 60_000 });
  const submit = (value = text) => { const clean = value.trim(); setText(clean); setTerm(clean); addRecentSearch(clean).then(setRecent); };
  const popular = categories.data?.categoryGroups.flatMap((group) => group.collections).slice(0, 10) ?? [];

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <Page>
        <View style={styles.bar}>
          <View style={styles.inputBox}>
            <Ionicons name="search-outline" size={19} color={colors.muted} />
            <TextInput
              ref={input}
              value={text}
              onChangeText={setText}
              onSubmitEditing={() => submit()}
              placeholder="Search books, authors, ISBN"
              placeholderTextColor={colors.muted}
              style={styles.input}
              returnKeyType="search"
              autoCorrect={false}
              testID="search-input"
            />
            {text ? <Pressable onPress={() => { setText(""); setTerm(""); input.current?.focus(); }} hitSlop={10} accessibilityLabel="Clear search"><Ionicons name="close-circle" size={19} color={colors.muted} /></Pressable> : null}
          </View>
        </View>
      </Page>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Page>
          {term.length > 1 ? (
            <>
              {results.isLoading ? <ActivityIndicator color={colors.brandPrimary} size="large" style={styles.loader} /> : null}
              {results.isError ? <EmptyState icon="cloud-offline-outline" title="Search failed" body={results.error.message} action="Try again" onPress={() => results.refetch()} /> : null}
              {results.data ? (
                results.data.products.length ? (
                  <>
                    <Text style={styles.resultsMeta}>{results.data.products.length}{results.data.pageInfo?.hasNextPage ? "+" : ""} books for “{term}”</Text>
                    <ProductGrid products={results.data.products} />
                  </>
                ) : (
                  <EmptyState icon="book-outline" title="No books found" body={`Nothing matched “${term}”. Try an author's name or a shorter word.`} />
                )
              ) : null}
            </>
          ) : (
            <View style={styles.suggestions}>
              {recent.length ? (
                <View style={styles.block}>
                  <View style={styles.blockHeader}>
                    <Text style={styles.blockTitle}>Recent searches</Text>
                    <Pressable onPress={() => clearRecentSearches().then(() => setRecent([]))} hitSlop={8}><Text style={styles.clear}>Clear</Text></Pressable>
                  </View>
                  {recent.map((item) => (
                    <Pressable key={item} onPress={() => submit(item)} style={styles.recentRow}>
                      <Ionicons name="time-outline" size={17} color={colors.muted} />
                      <Text style={styles.recentText}>{item}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
              {popular.length ? (
                <View style={styles.block}>
                  <Text style={styles.blockTitle}>Browse categories</Text>
                  <View style={styles.chips}>
                    {popular.map((item) => (
                      <Pressable key={item.handle} onPress={() => router.push({ pathname: "/products", params: { collection: item.handle } })} style={styles.chip}>
                        <Text style={styles.chipText}>{item.title}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}
            </View>
          )}
        </Page>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.surface },
  bar: { paddingHorizontal: PAGE_PADDING, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.divider },
  inputBox: { height: 46, borderRadius: 12, backgroundColor: colors.surfaceTertiary, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14 },
  input: { flex: 1, color: colors.onSurface, fontSize: 15, height: 46, outlineWidth: 0 },
  content: { paddingBottom: 28 },
  loader: { marginVertical: 80 },
  resultsMeta: { paddingHorizontal: PAGE_PADDING, paddingVertical: 14, color: colors.muted, fontSize: 13 },
  suggestions: { paddingTop: 8 },
  block: { paddingHorizontal: PAGE_PADDING, paddingTop: 16, gap: 10 },
  blockHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  blockTitle: { color: colors.onSurface, fontSize: 16, fontWeight: "800" },
  clear: { color: colors.brandPrimary, fontSize: 13, fontWeight: "700" },
  recentRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 40 },
  recentText: { color: colors.onSurfaceSecondary, fontSize: 14 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: 20, backgroundColor: colors.brandTertiary, paddingHorizontal: 14, minHeight: 36, justifyContent: "center" },
  chipText: { color: colors.onBrandTertiary, fontSize: 13, fontWeight: "700" },
}));
