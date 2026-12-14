import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, Product } from "@/src/api";
import { Header, ProductCard } from "@/src/components/storefront";
import { makeStyles, useTheme } from "@/src/theme";

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const [products, setProducts] = useState<Product[]>([]);
  const [bestsellers, setBestsellers] = useState<Product[]>([]);
  const [bestsellersHandle, setBestsellersHandle] = useState("lifetime-best-sellers");
  const [collections, setCollections] = useState<{ id: string; handle: string; title: string; description: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => { api.home().then((data) => { setProducts(data.products); setBestsellers(data.bestsellers ?? []); setBestsellersHandle(data.bestsellersHandle || "lifetime-best-sellers"); setCollections(data.collections); }).catch((err) => setError(err.message)).finally(() => setLoading(false)); }, []);

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Header onSearch={(value) => router.push({ pathname: "/products", params: { search: value } })} />
        <View style={styles.announcement}><Ionicons name="sparkles-outline" size={16} color={colors.onBrandSecondary} /><Text style={styles.announcementText}>Free shipping across India on 3+ books</Text></View>
        <View style={styles.hero}>
          <View style={styles.heroCopy}><Text style={styles.eyebrow}>THE JOY OF READING</Text><Text style={styles.heroTitle}>Stories that stay with you.</Text><Text style={styles.heroBody}>Discover enduring Gujarati literature, thoughtfully brought to every reader.</Text><Pressable onPress={() => router.push("/products")} style={styles.heroButton}><Text style={styles.heroButtonText}>Explore books</Text><Ionicons name="arrow-forward" size={17} color={colors.onBrandPrimary} /></Pressable></View>
          <View style={styles.heroSeal}><Text style={styles.sealYear}>1967</Text><Text style={styles.sealText}>A legacy in letters</Text></View>
        </View>
        {loading ? <ActivityIndicator color={colors.brandPrimary} size="large" style={styles.loader} /> : null}
        {error ? <View style={styles.error}><Text style={styles.errorText}>{error}</Text><Text style={styles.errorHint}>Check the Shopify connection and try again.</Text></View> : null}
        {!loading && !error ? <>
          <SectionHeading title="New releases" action="View all" onPress={() => router.push("/products")} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>{products.slice(0, 8).map((product) => <ProductCard key={product.id} product={product} />)}</ScrollView>
          <View style={styles.editorNote}><Text style={styles.eyebrow}>EDITOR’S SHELF</Text><Text style={styles.noteTitle}>Beloved voices, new perspectives.</Text><Text style={styles.noteBody}>From timeless novels to thoughtful biographies, find your next meaningful read.</Text></View>
          <SectionHeading title="Browse by collection" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.collectionRow}>{collections.map((collection) => <Pressable key={collection.id} onPress={() => router.push({ pathname: "/products", params: { collection: collection.handle } })} style={styles.collection}><Text style={styles.collectionTitle}>{collection.title}</Text><Ionicons name="open-outline" size={17} color={colors.brandPrimary} /></Pressable>)}</ScrollView>
          {bestsellers.length ? <>
            <SectionHeading title="Lifetime bestsellers" action="See all" onPress={() => router.push({ pathname: "/products", params: { collection: bestsellersHandle } })} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>{bestsellers.map((product) => <ProductCard key={product.id} product={product} />)}</ScrollView>
          </> : null}
          <View style={styles.newsletter}><Text style={styles.eyebrow}>THE NAVBHARAT LETTER</Text><Text style={styles.newsletterTitle}>A little literature, every month.</Text><Text style={styles.noteBody}>New releases, author stories, and quiet reading recommendations.</Text><Pressable onPress={() => router.push("/account")} style={styles.newsletterButton}><Text style={styles.newsletterButtonText}>Join the reading circle</Text></Pressable></View>
        </> : null}
        <Text style={styles.footer}>NAVBHARAT SAHITYA MANDIR  ·  EST. 1967</Text>
      </ScrollView>
    </View>
  );
}

function SectionHeading({ title, action, onPress }: { title: string; action?: string; onPress?: () => void }) {
  const styles = useStyles();
  return <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>{title}</Text>{action && onPress ? <Pressable onPress={onPress}><Text style={styles.sectionAction}>{action}</Text></Pressable> : null}</View>;
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.surface }, content: { paddingBottom: 32, gap: 20 },
  announcement: { marginHorizontal: 20, backgroundColor: colors.brandSecondary, borderRadius: 12, padding: 12, flexDirection: "row", alignItems: "center", gap: 8 }, announcementText: { color: colors.onBrandSecondary, fontSize: 12, fontWeight: "700" },
  hero: { marginHorizontal: 20, borderRadius: 24, backgroundColor: colors.brandPrimary, padding: 24, minHeight: 290, flexDirection: "row", overflow: "hidden" }, heroCopy: { flex: 1, justifyContent: "center", gap: 12 }, eyebrow: { color: colors.brandSecondary, fontSize: 11, fontWeight: "800", letterSpacing: 1.5 }, heroTitle: { color: colors.onBrandPrimary, fontSize: 32, fontWeight: "800", lineHeight: 37 }, heroBody: { color: colors.brandTertiary, fontSize: 14, lineHeight: 21 }, heroButton: { alignSelf: "flex-start", borderRadius: 22, backgroundColor: colors.brandSecondary, paddingHorizontal: 16, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8 }, heroButtonText: { color: colors.onBrandSecondary, fontSize: 13, fontWeight: "800" }, heroSeal: { width: 82, height: 82, borderRadius: 41, borderWidth: 1, borderColor: colors.brandSecondary, justifyContent: "center", alignItems: "center", alignSelf: "flex-end", marginBottom: 6 }, sealYear: { color: colors.brandSecondary, fontSize: 21, fontWeight: "800" }, sealText: { color: colors.brandTertiary, fontSize: 8, textAlign: "center", marginTop: 3 },
  loader: { marginVertical: 60 }, error: { marginHorizontal: 20, padding: 18, backgroundColor: colors.surfaceSecondary, borderRadius: 16 }, errorText: { color: colors.error, fontSize: 15, fontWeight: "700" }, errorHint: { color: colors.muted, fontSize: 13, marginTop: 6 },
  sectionHeading: { paddingHorizontal: 20, flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }, sectionTitle: { color: colors.onSurface, fontSize: 23, fontWeight: "800" }, sectionAction: { color: colors.brandPrimary, fontSize: 13, fontWeight: "800" }, carousel: { paddingHorizontal: 20 },
  editorNote: { marginHorizontal: 20, backgroundColor: colors.surfaceSecondary, borderRadius: 20, padding: 22, gap: 9 }, noteTitle: { color: colors.onSurface, fontSize: 21, fontWeight: "800" }, noteBody: { color: colors.onSurfaceSecondary, fontSize: 14, lineHeight: 21 }, collectionRow: { paddingHorizontal: 20, gap: 10 }, collection: { width: 155, minHeight: 110, backgroundColor: colors.brandTertiary, borderRadius: 16, padding: 15, justifyContent: "space-between" }, collectionTitle: { color: colors.onBrandTertiary, fontSize: 16, fontWeight: "800" },
  newsletter: { marginHorizontal: 20, backgroundColor: colors.surfaceInverse, borderRadius: 20, padding: 24, gap: 10 }, newsletterTitle: { color: colors.onSurfaceInverse, fontSize: 22, fontWeight: "800" }, newsletterButton: { alignSelf: "flex-start", borderWidth: 1, borderColor: colors.brandSecondary, borderRadius: 20, paddingHorizontal: 15, minHeight: 42, justifyContent: "center" }, newsletterButtonText: { color: colors.brandSecondary, fontSize: 12, fontWeight: "800" }, footer: { color: colors.muted, textAlign: "center", fontSize: 10, letterSpacing: 1.2, paddingTop: 10 },
}));