import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Image, Pressable, Text, TextInput, View } from "react-native";

import { Money, Product } from "@/src/api";
import { makeStyles, useTheme } from "@/src/theme";

export function formatMoney(money?: Money | null) {
  if (!money) return "Price on request";
  const amount = Number(money.amount);
  return `${money.currencyCode === "INR" ? "₹" : money.currencyCode} ${amount.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

export function Header({ title, onSearch }: { title?: string; onSearch?: (value: string) => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.header}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => router.push("/")} style={styles.brandMark} accessibilityRole="button" accessibilityLabel="Home">
          <Text style={styles.brandInitial}>N</Text>
        </Pressable>
        <View style={styles.wordmark}><Text style={styles.brandName}>Navbharat</Text><Text style={styles.brandSub}>SAHITYA MANDIR</Text></View>
        <View style={styles.headerActions}>
          <Pressable onPress={() => router.push("/wishlist")} style={styles.iconButton} accessibilityLabel="Wishlist"><Ionicons name="heart-outline" size={22} color={colors.onSurface} /></Pressable>
          <Pressable onPress={() => router.push("/cart")} style={styles.iconButton} accessibilityLabel="Cart"><Ionicons name="bag-handle-outline" size={22} color={colors.onSurface} /></Pressable>
        </View>
      </View>
      {title ? <Text style={styles.pageTitle}>{title}</Text> : null}
      {onSearch ? <View style={styles.searchBox}><Ionicons name="search-outline" size={19} color={colors.muted} /><TextInput placeholder="Search books, authors, publishers" placeholderTextColor={colors.muted} onSubmitEditing={(event) => onSearch(event.nativeEvent.text)} style={styles.searchInput} returnKeyType="search" /></View> : null}
    </View>
  );
}

export function ProductCard({ product }: { product: Product }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const image = product.image?.src;
  return (
    <Pressable testID={`product-card-${product.handle}`} onPress={() => router.push(`/product/${product.handle}`)} style={({ pressed }) => [styles.productCard, pressed && styles.pressed]} accessibilityRole="button">
      <View style={styles.coverFrame}>{image ? <Image source={{ uri: image }} style={styles.cover} resizeMode="cover" /> : <MaterialCommunityIcons name="book-open-page-variant" size={48} color={colors.brandPrimary} />}</View>
      <Text style={styles.productTitle} numberOfLines={2}>{product.title}</Text>
      <Text style={styles.productMeta} numberOfLines={1}>{product.vendor}</Text>
      <View style={styles.priceRow}><Text style={styles.price}>{formatMoney(product.price)}</Text>{product.compareAtPrice && product.compareAtPrice.amount !== product.price?.amount ? <Text style={styles.compare}>{formatMoney(product.compareAtPrice)}</Text> : null}</View>
      <Pressable testID={`product-view-${product.handle}`} onPress={() => router.push(`/product/${product.handle}`)} style={styles.addButton}><Text style={styles.addButtonText}>View book</Text><Ionicons name="arrow-forward" size={15} color={colors.onBrandPrimary} /></Pressable>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8, gap: 14 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandMark: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.brandPrimary, alignItems: "center", justifyContent: "center" },
  brandInitial: { color: colors.onBrandPrimary, fontSize: 22, fontWeight: "800" },
  wordmark: { flex: 1 },
  brandName: { color: colors.brandPrimary, fontSize: 20, fontWeight: "800", letterSpacing: 0.2 },
  brandSub: { color: colors.muted, fontSize: 9, fontWeight: "700", letterSpacing: 1.5 },
  headerActions: { flexDirection: "row", gap: 4 },
  iconButton: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  pageTitle: { color: colors.onSurface, fontSize: 28, fontWeight: "800" },
  searchBox: { height: 48, borderRadius: 24, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border, flexDirection: "row", alignItems: "center", paddingHorizontal: 16, gap: 8 },
  searchInput: { flex: 1, color: colors.onSurface, fontSize: 14 },
  productCard: { width: 172, marginRight: 14 },
  pressed: { opacity: 0.78 },
  coverFrame: { height: 220, backgroundColor: colors.surfaceTertiary, borderRadius: 14, alignItems: "center", justifyContent: "center", overflow: "hidden", marginBottom: 12 },
  cover: { width: "100%", height: "100%" },
  productTitle: { color: colors.onSurface, fontSize: 15, lineHeight: 20, fontWeight: "700" },
  productMeta: { color: colors.muted, fontSize: 12, marginTop: 4 },
  priceRow: { flexDirection: "row", gap: 6, alignItems: "center", marginTop: 8 },
  price: { color: colors.brandPrimary, fontSize: 15, fontWeight: "800" },
  compare: { color: colors.muted, fontSize: 11, textDecorationLine: "line-through" },
  addButton: { minHeight: 40, borderRadius: 20, backgroundColor: colors.brandPrimary, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 10 },
  addButtonText: { color: colors.onBrandPrimary, fontSize: 12, fontWeight: "700" },
}));