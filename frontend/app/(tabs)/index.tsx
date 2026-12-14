import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/api";
import { AppHeader, BannerCarousel, CategoryTile, EmptyState, Page, PAGE_PADDING, ProductShelf, SearchLink, SectionHeader } from "@/src/components/storefront";
import { makeStyles, useTheme } from "@/src/theme";

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const home = useQuery({ queryKey: ["home"], queryFn: api.home, staleTime: 120_000 });
  const data = home.data;
  const subjects = data?.categoryGroups[0];
  const others = data?.categoryGroups.slice(1) ?? [];

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppHeader />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={home.isRefetching} onRefresh={() => { home.refetch(); }} tintColor={colors.brandPrimary} />}
      >
        <Page>
          <View style={styles.searchWrap}><SearchLink /></View>
          {data?.announcement ? (
            <View style={styles.announcement}>
              <Ionicons name="car-outline" size={17} color={colors.onBrandTertiary} />
              <Text style={styles.announcementText}>{data.announcement}</Text>
            </View>
          ) : null}

          {home.isLoading ? <ActivityIndicator color={colors.brandPrimary} size="large" style={styles.loader} /> : null}
          {home.isError ? (
            <EmptyState icon="cloud-offline-outline" title="Couldn't load the store" body={home.error.message} action="Try again" onPress={() => home.refetch()} />
          ) : null}

          {data ? (
            <View style={styles.sections}>
              <BannerCarousel banners={data.banners} />

              {subjects ? (
                <View style={styles.section}>
                  <SectionHeader title={subjects.title} action="All categories" onPress={() => router.navigate("/categories")} />
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
                    {subjects.collections.map((item) => <CategoryTile key={item.handle} item={item} />)}
                  </ScrollView>
                </View>
              ) : null}

              {data.shelves.map((shelf, i) => (
                <View key={shelf.handle} style={[styles.section, i % 2 === 1 && styles.tinted]}>
                  <SectionHeader title={shelf.title} action="See all" onPress={() => router.push({ pathname: "/products", params: { collection: shelf.handle } })} />
                  <ProductShelf products={shelf.products} />
                </View>
              ))}

              {others.map((group) => (
                <View key={group.title} style={styles.section}>
                  <SectionHeader title={group.title} />
                  <View style={styles.chips}>
                    {group.collections.map((item) => (
                      <Pressable key={item.handle} onPress={() => router.push({ pathname: "/products", params: { collection: item.handle } })} style={styles.chip} testID={`language-${item.handle}`}>
                        <Text style={styles.chipText}>{item.title}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ))}

              <View style={styles.footer}>
                <Text style={styles.footerTitle}>Navbharat Sahitya Mandir</Text>
                <Text style={styles.footerText}>Gujarati books since 1967 · Secure checkout · Delivery across India</Text>
              </View>
            </View>
          ) : null}
        </Page>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.surface },
  content: { paddingBottom: 28 },
  searchWrap: { paddingTop: 12 },
  announcement: { marginHorizontal: PAGE_PADDING, marginTop: 10, backgroundColor: colors.brandTertiary, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, flexDirection: "row", alignItems: "center", gap: 8 },
  announcementText: { color: colors.onBrandTertiary, fontSize: 12.5, fontWeight: "700", flex: 1 },
  loader: { marginVertical: 80 },
  sections: { gap: 8, paddingTop: 14 },
  section: { gap: 12, paddingVertical: 14 },
  tinted: { backgroundColor: colors.surfaceSecondary },
  categoryRow: { paddingHorizontal: PAGE_PADDING, gap: 6 },
  chips: { paddingHorizontal: PAGE_PADDING, flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 20, paddingHorizontal: 15, minHeight: 38, justifyContent: "center" },
  chipText: { color: colors.onSurfaceSecondary, fontSize: 13, fontWeight: "700" },
  footer: { marginHorizontal: PAGE_PADDING, marginTop: 10, paddingVertical: 20, borderTopWidth: 1, borderTopColor: colors.divider, alignItems: "center", gap: 4 },
  footerTitle: { color: colors.onSurface, fontSize: 14, fontWeight: "800" },
  footerText: { color: colors.muted, fontSize: 12, textAlign: "center" },
}));
