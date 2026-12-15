import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, getBookshelf, getWishlistHandles, setShelfStatus, shelfLabels, ShelfStatus, toggleWishlist } from "@/src/api";
import { useAddToBag } from "@/src/cart";
import { AppHeader, discountPercent, EmptyState, formatMoney, Page, PAGE_PADDING, useContentWidth } from "@/src/components/storefront";
import { makeStyles, useTheme } from "@/src/theme";

export default function ProductDetailScreen() {
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const width = useContentWidth();
  const product = useQuery({ queryKey: ["product", handle], queryFn: () => api.product(String(handle)), enabled: Boolean(handle) });
  const addToBag = useAddToBag();
  const [selectedImage, setSelectedImage] = useState(0);
  const [wishlisted, setWishlisted] = useState(false);
  const [status, setStatus] = useState<ShelfStatus | null>(null);
  const [message, setMessage] = useState("");
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!handle) return;
    getWishlistHandles().then((handles) => setWishlisted(handles.includes(String(handle))));
    getBookshelf().then((shelf) => setStatus(shelf[String(handle)]?.status ?? null));
  }, [handle]);

  const book = product.data;
  const images = book?.images?.length ? book.images : book?.image ? [book.image] : [];
  const off = book ? discountPercent(book) : 0;
  const variantId = book?.variants.find((item) => item.availableForSale)?.id ?? book?.variants[0]?.id;
  const wide = width >= 760;

  const add = (thenCheckout: boolean) => {
    if (!variantId) return;
    setMessage("");
    addToBag.mutate(variantId, {
      onSuccess: () => { if (thenCheckout) router.push("/cart"); else setMessage("Added to your bag"); },
      onError: (err) => setMessage(err.message),
    });
  };
  const chooseShelf = async (next: ShelfStatus) => {
    if (!book) return;
    const value = status === next ? null : next;
    await setShelfStatus(book, value);
    setStatus(value);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppHeader back title="" />
      {product.isLoading ? <ActivityIndicator color={colors.brandPrimary} size="large" style={styles.loader} /> : null}
      {product.isError ? <EmptyState icon="book-outline" title="Book not found" body={product.error.message} action="Go back" onPress={() => router.back()} /> : null}
      {book ? (
        <>
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <Page>
              <View style={[styles.layout, wide && styles.layoutWide]}>
                <View style={[styles.gallery, wide && styles.galleryWide]}>
                  <View style={styles.mainImage}>
                    {images[selectedImage]?.src ? <Image source={{ uri: images[selectedImage].src }} style={styles.image} resizeMode="contain" /> : <Ionicons name="book-outline" size={72} color={colors.borderStrong} />}
                    {off > 0 ? <View style={styles.offBadge}><Text style={styles.offText}>{off}% OFF</Text></View> : null}
                    <Pressable onPress={async () => setWishlisted(await toggleWishlist(book.handle))} style={styles.heart} accessibilityLabel={wishlisted ? "Remove from wishlist" : "Add to wishlist"} testID="wishlist-toggle">
                      <Ionicons name={wishlisted ? "heart" : "heart-outline"} size={23} color={wishlisted ? colors.error : colors.onSurface} />
                    </Pressable>
                  </View>
                  {images.length > 1 ? (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbs}>
                      {images.map((image, index) => (
                        <Pressable key={`${image.src}-${index}`} onPress={() => setSelectedImage(index)} style={[styles.thumb, index === selectedImage && styles.thumbActive]}>
                          {image.src ? <Image source={{ uri: image.src }} style={styles.image} /> : null}
                        </Pressable>
                      ))}
                    </ScrollView>
                  ) : null}
                </View>

                <View style={styles.info}>
                  <Text style={styles.title}>{book.title}</Text>
                  {book.author ? <Text style={styles.author}>by <Text style={styles.authorName}>{book.author}</Text></Text> : null}
                  <Text style={styles.publisher}>{book.publisher || book.vendor}</Text>
                  <View style={styles.priceRow}>
                    <Text style={styles.price}>{formatMoney(book.price)}</Text>
                    {off > 0 ? <><Text style={styles.compare}>{formatMoney(book.compareAtPrice)}</Text><Text style={styles.save}>Save {off}%</Text></> : null}
                  </View>
                  <Text style={[styles.stock, !book.availableForSale && styles.outOfStock]}>{book.availableForSale ? "In stock · Delivery across India" : "Currently out of stock"}</Text>

                  <View style={styles.shelfBox}>
                    <Text style={styles.shelfTitle}>Add to My Books</Text>
                    <View style={styles.shelfRow}>
                      {(["want", "reading", "read"] as ShelfStatus[]).map((item) => (
                        <Pressable key={item} onPress={() => chooseShelf(item)} style={[styles.shelfChip, status === item && styles.shelfChipActive]} testID={`shelf-${item}`}>
                          {status === item ? <Ionicons name="checkmark" size={14} color={colors.onBrandPrimary} /> : null}
                          <Text style={[styles.shelfChipText, status === item && styles.shelfChipTextActive]}>{shelfLabels[item]}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>

                  {book.description ? (
                    <View style={styles.block}>
                      <Text style={styles.blockTitle}>About this book</Text>
                      <Text style={styles.description} numberOfLines={expanded ? undefined : 6}>{book.description}</Text>
                      {book.description.length > 280 ? <Pressable onPress={() => setExpanded(!expanded)}><Text style={styles.more}>{expanded ? "Show less" : "Read more"}</Text></Pressable> : null}
                    </View>
                  ) : null}

                  <View style={styles.block}>
                    <Text style={styles.blockTitle}>Book details</Text>
                    {(book.details?.length ? book.details : [{ label: "Publisher", value: book.vendor }]).map((item) => <Detail key={item.label} label={item.label} value={item.value} links={"links" in item ? item.links : undefined} />)}
                    {book.variants.length > 1 ? <Detail label="Editions" value={book.variants.map((v) => v.title).join(", ")} /> : null}
                  </View>
                  {message ? <Text style={[styles.message, addToBag.isError && styles.messageError]}>{message}</Text> : null}
                </View>
              </View>
            </Page>
          </ScrollView>

          <View style={[styles.buyBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
            <Page>
              <View style={styles.buyRow}>
                <Pressable disabled={!book.availableForSale || addToBag.isPending} onPress={() => add(false)} style={({ pressed }) => [styles.secondaryButton, !book.availableForSale && styles.disabled, pressed && styles.pressed]} testID="add-to-bag">
                  <Ionicons name="bag-add-outline" size={19} color={colors.brandPrimary} />
                  <Text style={styles.secondaryText}>Add to bag</Text>
                </Pressable>
                <Pressable disabled={!book.availableForSale || addToBag.isPending} onPress={() => add(true)} style={({ pressed }) => [styles.primaryButton, !book.availableForSale && styles.disabled, pressed && styles.pressed]} testID="buy-now">
                  {addToBag.isPending ? <ActivityIndicator color={colors.onBrandPrimary} /> : <Text style={styles.primaryText}>{book.availableForSale ? "Buy now" : "Out of stock"}</Text>}
                </Pressable>
              </View>
            </Page>
          </View>
        </>
      ) : null}
    </View>
  );
}

function Detail({ label, value, links }: { label: string; value: string; links?: { handle: string; title: string }[] }) {
  const styles = useStyles();
  return (
    <View style={styles.detail}>
      <Text style={styles.detailLabel}>{label}</Text>
      {links?.length ? (
        <View style={styles.detailLinks}>
          {links.map((link) => (
            <Pressable key={link.handle} onPress={() => router.push(`/product/${link.handle}`)} hitSlop={4}>
              <Text style={styles.detailLink}>{link.title}</Text>
            </Pressable>
          ))}
        </View>
      ) : <Text style={styles.detailValue}>{value}</Text>}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.surface },
  loader: { marginVertical: 80 },
  content: { paddingBottom: 24 },
  layout: { gap: 18 },
  layoutWide: { flexDirection: "row", paddingTop: 20, gap: 32 },
  gallery: { gap: 10 },
  galleryWide: { width: 380 },
  mainImage: { marginHorizontal: PAGE_PADDING, marginTop: 12, height: 380, borderRadius: 12, backgroundColor: colors.surfaceSecondary, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  image: { width: "100%", height: "100%" },
  offBadge: { position: "absolute", top: 14, left: 0, backgroundColor: colors.sale, paddingHorizontal: 9, paddingVertical: 4, borderTopRightRadius: 6, borderBottomRightRadius: 6 },
  offText: { color: colors.onSale, fontSize: 12, fontWeight: "800" },
  heart: { position: "absolute", top: 10, right: 10, width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border },
  thumbs: { paddingHorizontal: PAGE_PADDING, gap: 8 },
  thumb: { width: 54, height: 70, borderRadius: 6, overflow: "hidden", backgroundColor: colors.surfaceTertiary, borderWidth: 1, borderColor: colors.border },
  thumbActive: { borderColor: colors.brandPrimary, borderWidth: 2 },
  info: { flex: 1, paddingHorizontal: PAGE_PADDING, gap: 8 },
  title: { color: colors.onSurface, fontSize: 23, lineHeight: 29, fontWeight: "800" },
  author: { color: colors.muted, fontSize: 14 },
  authorName: { color: colors.brandPrimary, fontWeight: "700" },
  publisher: { color: colors.muted, fontSize: 11, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase" },
  priceRow: { flexDirection: "row", alignItems: "baseline", gap: 9, marginTop: 6, flexWrap: "wrap" },
  price: { color: colors.onSurface, fontSize: 25, fontWeight: "800" },
  compare: { color: colors.muted, fontSize: 15, textDecorationLine: "line-through" },
  save: { color: colors.sale, fontSize: 14, fontWeight: "800" },
  stock: { color: colors.success, fontSize: 13, fontWeight: "700" },
  outOfStock: { color: colors.error },
  shelfBox: { marginTop: 10, borderRadius: 12, backgroundColor: colors.surfaceSecondary, padding: 12, gap: 9 },
  shelfTitle: { color: colors.onSurface, fontSize: 14, fontWeight: "800" },
  shelfRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  shelfChip: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 12, minHeight: 34 },
  shelfChipActive: { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary },
  shelfChipText: { color: colors.onSurfaceSecondary, fontSize: 12.5, fontWeight: "700" },
  shelfChipTextActive: { color: colors.onBrandPrimary },
  block: { marginTop: 12, gap: 8 },
  blockTitle: { color: colors.onSurface, fontSize: 16, fontWeight: "800" },
  description: { color: colors.onSurfaceSecondary, fontSize: 14.5, lineHeight: 22 },
  more: { color: colors.brandPrimary, fontSize: 13, fontWeight: "800" },
  detail: { flexDirection: "row", gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.divider },
  detailLabel: { width: 130, color: colors.muted, fontSize: 13 },
  detailValue: { flex: 1, color: colors.onSurface, fontSize: 13, fontWeight: "600" },
  detailLinks: { flex: 1, gap: 6 },
  detailLink: { color: colors.brandPrimary, fontSize: 13, fontWeight: "700", textDecorationLine: "underline" },
  message: { marginTop: 8, color: colors.success, fontSize: 13, fontWeight: "700" },
  messageError: { color: colors.error },
  buyBar: { borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface, paddingTop: 10 },
  buyRow: { flexDirection: "row", gap: 10, paddingHorizontal: PAGE_PADDING },
  secondaryButton: { flex: 1, minHeight: 50, borderRadius: 10, borderWidth: 1.5, borderColor: colors.brandPrimary, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 },
  secondaryText: { color: colors.brandPrimary, fontSize: 15, fontWeight: "800" },
  primaryButton: { flex: 1, minHeight: 50, borderRadius: 10, backgroundColor: colors.brandPrimary, alignItems: "center", justifyContent: "center" },
  primaryText: { color: colors.onBrandPrimary, fontSize: 15, fontWeight: "800" },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
}));
