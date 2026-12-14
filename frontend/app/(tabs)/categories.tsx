import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, CategoryItem } from "@/src/api";
import { AppHeader, EmptyState, Page, PAGE_PADDING, useContentWidth } from "@/src/components/storefront";
import { makeStyles, useTheme } from "@/src/theme";

export default function CategoriesScreen() {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const width = useContentWidth();
  const columns = width < 600 ? 2 : width < 900 ? 3 : 4;
  const tileWidth = Math.floor((width - PAGE_PADDING * 2 - 12 * (columns - 1)) / columns);
  const categories = useQuery({ queryKey: ["categories"], queryFn: api.categories, staleTime: 300_000 });

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppHeader title="Categories" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Page>
          {categories.isLoading ? <ActivityIndicator color={colors.brandPrimary} size="large" style={styles.loader} /> : null}
          {categories.isError ? <EmptyState icon="cloud-offline-outline" title="Couldn't load categories" body={categories.error.message} action="Try again" onPress={() => categories.refetch()} /> : null}
          {categories.data?.categoryGroups.map((group) => (
            <View key={group.title} style={styles.group}>
              <Text style={styles.groupTitle}>{group.title}</Text>
              <View style={styles.grid}>
                {group.collections.map((item) => <Tile key={item.handle} item={item} width={tileWidth} />)}
              </View>
            </View>
          ))}
        </Page>
      </ScrollView>
    </View>
  );
}

function Tile({ item, width }: { item: CategoryItem; width: number }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable onPress={() => router.push({ pathname: "/products", params: { collection: item.handle } })} style={({ pressed }) => [styles.tile, { width }, pressed && styles.pressed]} testID={`category-tile-${item.handle}`}>
      <View style={styles.tileIcon}>
        {item.image ? <Image source={{ uri: item.image }} style={styles.tileImage} /> : <Ionicons name={item.icon as keyof typeof Ionicons.glyphMap} size={22} color={colors.brandPrimary} />}
      </View>
      <Text style={styles.tileText} numberOfLines={2}>{item.title}</Text>
      <Ionicons name="chevron-forward" size={16} color={colors.muted} />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.surface },
  content: { paddingBottom: 28 },
  loader: { marginVertical: 80 },
  group: { paddingTop: 20, gap: 12 },
  groupTitle: { paddingHorizontal: PAGE_PADDING, color: colors.onSurface, fontSize: 18, fontWeight: "800" },
  grid: { paddingHorizontal: PAGE_PADDING, flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tile: { minHeight: 64, borderRadius: 12, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 10 },
  tileIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brandTertiary, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  tileImage: { width: 40, height: 40 },
  tileText: { flex: 1, color: colors.onSurface, fontSize: 13.5, fontWeight: "700", lineHeight: 17 },
  pressed: { opacity: 0.75 },
}));
