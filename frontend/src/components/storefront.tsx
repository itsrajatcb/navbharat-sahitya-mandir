import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ReactNode, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, Text, useWindowDimensions, View, type ScrollViewInstance } from "react-native";

import { Banner, CategoryItem, Money, Product } from "@/src/api";
import { useAddToBag, useCart } from "@/src/cart";
import { makeStyles, useTheme } from "@/src/theme";

const logoMark = require("@/assets/images/logo-mark.png");

/** Widest the content gets on a big screen (website on a laptop). */
export const MAX_CONTENT_WIDTH = 1100;
export const PAGE_PADDING = 16;

export function formatMoney(money?: Money | null) {
  if (!money) return "Price on request";
  const amount = Number(money.amount);
  return `${money.currencyCode === "INR" ? "₹" : `${money.currencyCode} `}${amount.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

export function discountPercent(product: Pick<Product, "price" | "compareAtPrice">) {
  const price = Number(product.price?.amount ?? 0);
  const compare = Number(product.compareAtPrice?.amount ?? 0);
  if (!price || !compare || compare <= price) return 0;
  return Math.round(((compare - price) / compare) * 100);
}

export function useContentWidth() {
  const { width } = useWindowDimensions();
  return Math.min(width, MAX_CONTENT_WIDTH);
}

/** Top bar: logo (or back arrow + title) on the left, bag with item count on the right. */
export function AppHeader({ title, back }: { title?: string; back?: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { data: cart } = useCart();
  const count = cart?.totalQuantity ?? 0;
  return (
    <View style={styles.header}>
      {back ? (
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={styles.iconButton} accessibilityLabel="Go back" testID="header-back">
          <Ionicons name="arrow-back" size={24} color={colors.onSurface} />
        </Pressable>
      ) : null}
      {title ? (
        <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
      ) : (
        <Pressable onPress={() => router.navigate("/")} style={styles.brand} accessibilityRole="button" accessibilityLabel="Navbharat home">
          <Image source={logoMark} style={styles.logo} resizeMode="contain" />
          <View>
            <Text style={styles.brandName}>navbharat</Text>
            <Text style={styles.brandSub}>SAHITYA MANDIR</Text>
          </View>
        </Pressable>
      )}
      <Pressable onPress={() => router.push("/cart")} style={styles.iconButton} accessibilityLabel={`Bag, ${count} items`} testID="header-bag">
        <Ionicons name="bag-handle-outline" size={25} color={colors.onSurface} />
        {count > 0 ? <View style={styles.badge}><Text style={styles.badgeText}>{count > 99 ? "99+" : count}</Text></View> : null}
      </Pressable>
    </View>
  );
}

/** Looks like a search box; opens the Search tab. */
export function SearchLink() {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable onPress={() => router.navigate("/search")} style={styles.searchLink} accessibilityRole="search" testID="home-search">
      <Ionicons name="search-outline" size={19} color={colors.muted} />
      <Text style={styles.searchLinkText}>Search books, authors, ISBN</Text>
    </Pressable>
  );
}

export function SectionHeader({ title, action, onPress }: { title: string; action?: string; onPress?: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action && onPress ? (
        <Pressable onPress={onPress} style={styles.sectionAction} hitSlop={8}>
          <Text style={styles.sectionActionText}>{action}</Text>
          <Ionicons name="chevron-forward" size={15} color={colors.brandPrimary} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Book card used in shelves and grids: cover, discount badge, title, author, price, Add to bag. */
export function ProductCard({ product, width }: { product: Product; width: number }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const addToBag = useAddToBag();
  const [added, setAdded] = useState(false);
  const off = discountPercent(product);
  const variantId = product.variants.find((item) => item.availableForSale)?.id ?? product.variants[0]?.id;
  const open = () => router.push(`/product/${product.handle}`);

  const add = () => {
    if (!variantId) return open();
    addToBag.mutate(variantId, { onSuccess: () => { setAdded(true); setTimeout(() => setAdded(false), 1600); } });
  };

  return (
    <View style={[styles.card, { width }]} testID={`product-card-${product.handle}`}>
      <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={product.title}>
        <View style={[styles.cover, { height: Math.round(width * 1.42) }]}>
          {product.image?.src ? <Image source={{ uri: product.image.src }} style={styles.coverImage} resizeMode="cover" /> : <Ionicons name="book-outline" size={40} color={colors.borderStrong} />}
          {off > 0 ? <View style={styles.offBadge}><Text style={styles.offText}>{off}% OFF</Text></View> : null}
        </View>
        <Text style={styles.cardTitle} numberOfLines={2}>{product.title}</Text>
        <Text style={styles.cardAuthor} numberOfLines={1}>{product.author || product.publisher || product.vendor}</Text>
        <View style={styles.priceRow}>
          <Text style={styles.price}>{formatMoney(product.price)}</Text>
          {off > 0 ? <Text style={styles.compare}>{formatMoney(product.compareAtPrice)}</Text> : null}
        </View>
      </Pressable>
      {product.availableForSale ? (
        <Pressable onPress={add} disabled={addToBag.isPending} style={({ pressed }) => [styles.addButton, added && styles.addedButton, pressed && styles.pressed]} testID={`add-to-bag-${product.handle}`}>
          {addToBag.isPending ? <ActivityIndicator size="small" color={colors.onBrandPrimary} /> : (
            <>
              <Ionicons name={added ? "checkmark" : "bag-add-outline"} size={15} color={added ? colors.onBrandTertiary : colors.onBrandPrimary} />
              <Text style={[styles.addText, added && styles.addedText]}>{added ? "Added" : "Add to bag"}</Text>
            </>
          )}
        </Pressable>
      ) : (
        <View style={[styles.addButton, styles.soldOut]}><Text style={styles.soldOutText}>Out of stock</Text></View>
      )}
      {addToBag.isError ? <Text style={styles.cardError} numberOfLines={2}>{addToBag.error.message}</Text> : null}
    </View>
  );
}

/** Horizontal row of books. */
export function ProductShelf({ products }: { products: Product[] }) {
  const styles = useStyles();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shelf}>
      {products.map((product) => <ProductCard key={product.id} product={product} width={148} />)}
    </ScrollView>
  );
}

/** Books two per row on phones, more on wider screens. */
export function ProductGrid({ products }: { products: Product[] }) {
  const styles = useStyles();
  const width = useContentWidth();
  const columns = width < 600 ? 2 : width < 900 ? 3 : width < 1050 ? 4 : 5;
  const gap = 12;
  const cardWidth = Math.floor((width - PAGE_PADDING * 2 - gap * (columns - 1)) / columns);
  return (
    <View style={[styles.grid, { columnGap: gap }]}>
      {products.map((product) => <ProductCard key={product.id} product={product} width={cardWidth} />)}
    </View>
  );
}

/** Sliding banners that change every few seconds; tap opens a collection or a search. */
export function BannerCarousel({ banners }: { banners: Banner[] }) {
  const styles = useStyles();
  const width = useContentWidth();
  const wide = width >= 700;
  const [index, setIndex] = useState(0);
  const [ratio, setRatio] = useState(wide ? 2.6 : 1.25);
  const scroller = useRef<ScrollViewInstance>(null);
  const first = banners[0] ? (wide && banners[0].imageWide ? banners[0].imageWide : banners[0].image) : "";

  // Use the real shape of the banner artwork so nothing gets cropped.
  useEffect(() => {
    if (!first) return;
    Image.getSize(first, (w, h) => { if (w && h) setRatio(w / h); }, () => undefined);
  }, [first]);

  useEffect(() => {
    if (banners.length < 2) return;
    const timer = setInterval(() => {
      setIndex((current) => {
        const next = (current + 1) % banners.length;
        scroller.current?.scrollTo({ x: next * width, animated: true });
        return next;
      });
    }, 4500);
    return () => clearInterval(timer);
  }, [banners.length, width]);

  if (!banners.length) return null;
  const height = Math.round(width / ratio);
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
  const openBanner = (banner: Banner) => {
    if (banner.collection) router.push({ pathname: "/products", params: { collection: banner.collection } });
    else if (banner.search) router.navigate({ pathname: "/search", params: { q: banner.search } });
  };

  return (
    <View>
      <ScrollView ref={scroller} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onScroll} scrollEventThrottle={16} style={{ width }}>
        {banners.map((banner, i) => (
          <Pressable key={`${banner.image}-${i}`} onPress={() => openBanner(banner)} accessibilityRole="imagebutton" accessibilityLabel={banner.alt ?? "Banner"} testID={`banner-${i}`}>
            <Image source={{ uri: wide && banner.imageWide ? banner.imageWide : banner.image }} style={[styles.banner, { width, height }]} resizeMode="cover" />
          </Pressable>
        ))}
      </ScrollView>
      {banners.length > 1 ? (
        <View style={styles.dots}>
          {banners.map((banner, i) => <View key={`dot-${i}`} style={[styles.dot, i === index && styles.dotActive]} />)}
        </View>
      ) : null}
    </View>
  );
}

/** Round icon/picture tile for a category (collection). */
export function CategoryTile({ item, size = 76 }: { item: CategoryItem; size?: number }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable onPress={() => router.push({ pathname: "/products", params: { collection: item.handle } })} style={[styles.categoryTile, { width: size + 12 }]} testID={`category-${item.handle}`}>
      <View style={[styles.categoryCircle, { width: size, height: size, borderRadius: size / 2 }]}>
        {item.image ? <Image source={{ uri: item.image }} style={{ width: size, height: size }} resizeMode="cover" /> : <Ionicons name={item.icon as keyof typeof Ionicons.glyphMap} size={Math.round(size * 0.4)} color={colors.brandPrimary} />}
      </View>
      <Text style={styles.categoryText} numberOfLines={2}>{item.title}</Text>
    </Pressable>
  );
}

/** Centers content and caps its width on large screens. */
export function Page({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <View style={styles.page}>{children}</View>;
}

export function EmptyState({ icon, title, body, action, onPress }: { icon: keyof typeof Ionicons.glyphMap; title: string; body?: string; action?: string; onPress?: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}><Ionicons name={icon} size={34} color={colors.brandPrimary} /></View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {body ? <Text style={styles.emptyBody}>{body}</Text> : null}
      {action && onPress ? <Pressable onPress={onPress} style={styles.emptyButton}><Text style={styles.emptyButtonText}>{action}</Text></Pressable> : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  page: { width: "100%", maxWidth: MAX_CONTENT_WIDTH, alignSelf: "center" },
  header: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: PAGE_PADDING - 4, minHeight: 56, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.divider },
  brand: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 4 },
  logo: { width: 34, height: 34 },
  brandName: { color: colors.onSurface, fontSize: 20, fontWeight: "700", letterSpacing: 0.3, lineHeight: 22 },
  brandSub: { color: colors.brandPrimary, fontSize: 9, fontWeight: "800", letterSpacing: 1.6 },
  headerTitle: { flex: 1, color: colors.onSurface, fontSize: 18, fontWeight: "800", paddingLeft: 4 },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", top: 4, right: 2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.sale, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  badgeText: { color: colors.onSale, fontSize: 10, fontWeight: "800" },
  searchLink: { marginHorizontal: PAGE_PADDING, height: 46, borderRadius: 12, backgroundColor: colors.surfaceTertiary, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14 },
  searchLinkText: { color: colors.muted, fontSize: 14 },
  sectionHeader: { paddingHorizontal: PAGE_PADDING, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  sectionTitle: { color: colors.onSurface, fontSize: 19, fontWeight: "800", flex: 1 },
  sectionAction: { flexDirection: "row", alignItems: "center", gap: 2, minHeight: 32 },
  sectionActionText: { color: colors.brandPrimary, fontSize: 13, fontWeight: "700" },
  card: { gap: 0 },
  cover: { borderRadius: 8, backgroundColor: colors.surfaceTertiary, overflow: "hidden", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.divider },
  coverImage: { width: "100%", height: "100%" },
  offBadge: { position: "absolute", top: 8, left: 0, backgroundColor: colors.sale, paddingHorizontal: 7, paddingVertical: 3, borderTopRightRadius: 6, borderBottomRightRadius: 6 },
  offText: { color: colors.onSale, fontSize: 10, fontWeight: "800" },
  cardTitle: { color: colors.onSurface, fontSize: 13.5, lineHeight: 18, fontWeight: "700", marginTop: 8, minHeight: 36 },
  cardAuthor: { color: colors.muted, fontSize: 12, marginTop: 2 },
  priceRow: { flexDirection: "row", alignItems: "baseline", gap: 6, marginTop: 4, flexWrap: "wrap" },
  price: { color: colors.onSurface, fontSize: 15, fontWeight: "800" },
  compare: { color: colors.muted, fontSize: 12, textDecorationLine: "line-through" },
  addButton: { marginTop: 8, minHeight: 38, borderRadius: 8, backgroundColor: colors.brandPrimary, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  addedButton: { backgroundColor: colors.brandTertiary },
  addText: { color: colors.onBrandPrimary, fontSize: 13, fontWeight: "700" },
  addedText: { color: colors.onBrandTertiary },
  soldOut: { backgroundColor: colors.surfaceTertiary },
  soldOutText: { color: colors.onSurfaceTertiary, fontSize: 12, fontWeight: "700" },
  cardError: { color: colors.error, fontSize: 11, marginTop: 4 },
  pressed: { opacity: 0.8 },
  shelf: { paddingHorizontal: PAGE_PADDING, gap: 12 },
  grid: { paddingHorizontal: PAGE_PADDING, flexDirection: "row", flexWrap: "wrap", rowGap: 22 },
  banner: { backgroundColor: colors.surfaceTertiary },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.borderStrong },
  dotActive: { width: 18, backgroundColor: colors.brandPrimary },
  categoryTile: { alignItems: "center", gap: 7 },
  categoryCircle: { backgroundColor: colors.brandTertiary, alignItems: "center", justifyContent: "center", overflow: "hidden", borderWidth: 1, borderColor: colors.border },
  categoryText: { color: colors.onSurfaceSecondary, fontSize: 12, fontWeight: "600", textAlign: "center", lineHeight: 15 },
  empty: { alignItems: "center", paddingHorizontal: 32, paddingVertical: 56, gap: 10 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.brandTertiary, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  emptyTitle: { color: colors.onSurface, fontSize: 18, fontWeight: "800", textAlign: "center" },
  emptyBody: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: "center" },
  emptyButton: { marginTop: 8, minHeight: 46, borderRadius: 10, backgroundColor: colors.brandPrimary, paddingHorizontal: 22, alignItems: "center", justifyContent: "center" },
  emptyButtonText: { color: colors.onBrandPrimary, fontSize: 14, fontWeight: "800" },
}));
