import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, Cart } from "@/src/api";
import { CART_QUERY_KEY, useCart } from "@/src/cart";
import { AppHeader, formatMoney, Page } from "@/src/components/storefront";
import { makeStyles, useTheme } from "@/src/theme";

export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const cartQuery = useCart();
  const cart = cartQuery.data ?? null;
  const home = useQuery({ queryKey: ["home"], queryFn: api.home, staleTime: 120_000 });
  const minBooks = home.data?.freeShippingMinBooks ?? 3;
  // One shared bag: updating it here also updates the bag badge.
  const setCart = (next: Cart | null) => queryClient.setQueryData(CART_QUERY_KEY, next);
  const [coupon, setCoupon] = useState("");
  const [message, setMessage] = useState("");
  const loading = cartQuery.isLoading;
  const [busyLine, setBusyLine] = useState<string | null>(null);
  const updateQuantity = async (lineId: string, quantity: number) => {
    if (!cart || busyLine) return;
    setBusyLine(lineId);
    setMessage("");
    try {
      setCart(await api.updateCart(cart.id, [{ id: lineId, quantity }]));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not update bag");
    } finally {
      setBusyLine(null);
    }
  };
  const [couponBusy, setCouponBusy] = useState(false);
  const [messageIsError, setMessageIsError] = useState(false);
  const say = (text: string, isError = false) => { setMessage(text); setMessageIsError(isError); };
  const appliedCodes = (cart?.discountCodes ?? []).filter((item) => item.applicable);
  const applyCoupon = async () => {
    const code = coupon.trim();
    if (!cart || !code || couponBusy) return;
    setCouponBusy(true);
    say("");
    try {
      const next = await api.discount(cart.id, code);
      setCart(next);
      setCoupon("");
      say(next.discountTotal ? `Coupon applied. You save ${formatMoney(next.discountTotal)}.` : "Coupon applied.");
    } catch (err) {
      say(err instanceof Error ? err.message : "Coupon could not be applied", true);
      // The backend removed the bad code; refresh so the bag shows what is really applied.
      cartQuery.refetch();
    } finally {
      setCouponBusy(false);
    }
  };
  const removeCoupon = async () => {
    if (!cart || couponBusy) return;
    setCouponBusy(true);
    say("");
    try { setCart(await api.discount(cart.id, "")); say("Coupon removed."); }
    catch (err) { say(err instanceof Error ? err.message : "Could not remove the coupon", true); }
    finally { setCouponBusy(false); }
  };
  const checkout = async () => {
    if (!cart?.checkoutUrl) return;
    if (Platform.OS === "web") { window.location.href = cart.checkoutUrl; return; }
    await WebBrowser.openBrowserAsync(cart.checkoutUrl);
    // Back from checkout: if the order was placed, Shopify closes this bag, so reload it
    // (the bag then shows empty and the badge clears).
    cartQuery.refetch();
  };

  return <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}><AppHeader back title="My bag" /><ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}><Page><View style={styles.inner}>{loading ? <ActivityIndicator color={colors.brandPrimary} size="large" style={styles.loader} /> : !cart || cart.lines.length === 0 ? <View style={styles.empty}><Ionicons name="bag-outline" size={50} color={colors.brandPrimary} /><Text style={styles.emptyTitle}>Your bag is waiting</Text><Text style={styles.emptyText}>Find a book that deserves a place on your shelf.</Text><Pressable onPress={() => router.push("/products")} style={styles.primaryButton}><Text style={styles.primaryButtonText}>Browse books</Text></Pressable></View> : <><View style={styles.shipping}><Ionicons name="car-outline" size={19} color={colors.success} /><Text style={styles.shippingText}>{cart.totalQuantity >= minBooks ? "You qualify for free shipping across India." : `Add ${minBooks - cart.totalQuantity} more book${minBooks - cart.totalQuantity === 1 ? "" : "s"} for free shipping.`}</Text></View>{cart.lines.map((line) => <View key={line.id} style={[styles.line, busyLine === line.id && styles.lineBusy]}><View style={styles.lineImage}>{line.image?.src ? <Image source={{ uri: line.image.src }} style={styles.image} /> : <MaterialCommunityIcons name="book-open-page-variant" size={25} color={colors.brandPrimary} />}</View><View style={styles.lineInfo}><Text style={styles.lineTitle} numberOfLines={2}>{line.title}</Text><Text style={styles.linePrice}>{formatMoney(line.price)}</Text><View style={styles.quantity}><Pressable onPress={() => updateQuantity(line.id, line.quantity - 1)} disabled={line.quantity <= 1 || busyLine !== null} testID={`qty-minus-${line.handle}`} style={styles.qtyButton}><Ionicons name="remove" size={16} color={line.quantity <= 1 ? colors.borderStrong : colors.onSurface} /></Pressable><Text style={styles.qtyText}>{line.quantity}</Text><Pressable onPress={() => updateQuantity(line.id, line.quantity + 1)} disabled={busyLine !== null} style={styles.qtyButton} testID={`qty-plus-${line.handle}`}><Ionicons name="add" size={16} color={colors.onSurface} /></Pressable><Pressable onPress={() => updateQuantity(line.id, 0)} disabled={busyLine !== null} style={styles.remove} testID={`remove-${line.handle}`}><Text style={styles.removeText}>Remove</Text></Pressable></View></View></View>)}{appliedCodes.length ? (
              <View style={styles.appliedCoupon} testID="applied-coupon">
                <Ionicons name="pricetag" size={17} color={colors.success} />
                <Text style={styles.appliedText}><Text style={styles.appliedCode}>{appliedCodes.map((item) => item.code.toUpperCase()).join(", ")}</Text> applied</Text>
                <Pressable onPress={removeCoupon} disabled={couponBusy} hitSlop={8} testID="remove-coupon"><Text style={styles.removeCoupon}>Remove</Text></Pressable>
              </View>
            ) : (
              <View style={styles.coupon}>
                <TextInput value={coupon} onChangeText={setCoupon} onSubmitEditing={applyCoupon} placeholder="Coupon code" placeholderTextColor={colors.muted} style={styles.couponInput} autoCapitalize="characters" autoCorrect={false} testID="coupon-input" />
                <Pressable onPress={applyCoupon} disabled={!coupon.trim() || couponBusy} style={[styles.apply, (!coupon.trim() || couponBusy) && styles.applyDisabled]} testID="apply-coupon">
                  {couponBusy ? <ActivityIndicator size="small" color={colors.onBrandPrimary} /> : <Text style={styles.applyText}>Apply</Text>}
                </Pressable>
              </View>
            )}{message ? <Text style={[styles.message, messageIsError && styles.messageError]} testID="bag-message">{message}</Text> : null}<View style={styles.summary}><View style={styles.summaryRow}><Text style={styles.summaryLabel}>Subtotal</Text><Text style={styles.summaryValue}>{formatMoney(cart.cost.subtotalAmount)}</Text></View>{cart.discountTotal ? <View style={styles.summaryRow}><Text style={styles.summaryLabel}>Coupon discount</Text><Text style={styles.discountValue}>−{formatMoney(cart.discountTotal)}</Text></View> : null}<View style={styles.summaryRow}><Text style={styles.summaryLabel}>Shipping</Text><Text style={styles.free}>{cart.totalQuantity >= minBooks ? "FREE" : "Calculated at checkout"}</Text></View><View style={styles.divider} /><View style={styles.summaryRow}><Text style={styles.totalLabel}>Total</Text><Text style={styles.totalValue}>{formatMoney(cart.cost.totalAmount || cart.cost.subtotalAmount)}</Text></View></View><Pressable onPress={checkout} style={styles.checkout}><Text style={styles.checkoutText}>Secure checkout</Text><Ionicons name="arrow-forward" size={18} color={colors.onBrandPrimary} /></Pressable><Text style={styles.checkoutNote}>Checkout is securely completed on Shopify.</Text></>}</View></Page></ScrollView></View>;
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.surface }, content: { paddingBottom: 36 }, inner: { gap: 16, paddingTop: 16 }, loader: { marginVertical: 80 }, shipping: { marginHorizontal: 20, borderRadius: 13, backgroundColor: colors.brandTertiary, padding: 13, flexDirection: "row", alignItems: "center", gap: 8 }, shippingText: { color: colors.onBrandTertiary, fontSize: 12, fontWeight: "700", flex: 1 }, line: { marginHorizontal: 20, flexDirection: "row", gap: 13, paddingVertical: 6 }, lineBusy: { opacity: 0.5 }, lineImage: { width: 72, height: 92, borderRadius: 10, backgroundColor: colors.surfaceTertiary, alignItems: "center", justifyContent: "center", overflow: "hidden" }, image: { width: "100%", height: "100%" }, lineInfo: { flex: 1, gap: 6 }, lineTitle: { color: colors.onSurface, fontSize: 15, lineHeight: 20, fontWeight: "700" }, linePrice: { color: colors.brandPrimary, fontSize: 14, fontWeight: "800" }, quantity: { flexDirection: "row", alignItems: "center", gap: 10 }, qtyButton: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" }, qtyText: { color: colors.onSurface, fontWeight: "800" }, remove: { marginLeft: "auto", minHeight: 36, justifyContent: "center" }, removeText: { color: colors.error, fontSize: 11, fontWeight: "700" }, coupon: { marginHorizontal: 20, borderRadius: 12, borderWidth: 1, borderColor: colors.border, flexDirection: "row", paddingLeft: 14, overflow: "hidden" }, couponInput: { flex: 1, minHeight: 46, color: colors.onSurface, fontSize: 13 }, apply: { paddingHorizontal: 17, justifyContent: "center", backgroundColor: colors.surfaceSecondary }, applyText: { color: colors.brandPrimary, fontSize: 13, fontWeight: "800" }, summary: { marginHorizontal: 20, backgroundColor: colors.surfaceSecondary, borderRadius: 16, padding: 17, gap: 12 }, summaryRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, summaryLabel: { color: colors.muted, fontSize: 13 }, summaryValue: { color: colors.onSurfaceSecondary, fontSize: 14, fontWeight: "700" }, free: { color: colors.success, fontSize: 12, fontWeight: "800" }, divider: { height: 1, backgroundColor: colors.divider }, totalLabel: { color: colors.onSurface, fontSize: 16, fontWeight: "800" }, totalValue: { color: colors.brandPrimary, fontSize: 19, fontWeight: "800" }, checkout: { marginHorizontal: 20, minHeight: 54, borderRadius: 27, backgroundColor: colors.brandPrimary, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 9 }, checkoutText: { color: colors.onBrandPrimary, fontSize: 15, fontWeight: "800" }, checkoutNote: { color: colors.muted, fontSize: 11, textAlign: "center" }, message: { marginHorizontal: 20, marginTop: -6, color: colors.success, fontSize: 13, fontWeight: "700" }, messageError: { color: colors.error }, applyDisabled: { opacity: 0.5 }, discountValue: { color: colors.success, fontSize: 14, fontWeight: "800" }, appliedCoupon: { marginHorizontal: 20, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 10, borderWidth: 1, borderStyle: "dashed", borderColor: colors.success, backgroundColor: colors.brandTertiary, paddingHorizontal: 12, minHeight: 48 }, appliedText: { flex: 1, color: colors.onSurface, fontSize: 13.5 }, appliedCode: { fontWeight: "800", letterSpacing: 0.5 }, removeCoupon: { color: colors.error, fontSize: 13, fontWeight: "700" }, empty: { alignItems: "center", paddingHorizontal: 28, paddingTop: 80, gap: 10 }, emptyTitle: { color: colors.onSurface, fontSize: 22, fontWeight: "800" }, emptyText: { color: colors.muted, textAlign: "center", fontSize: 14, lineHeight: 21 }, primaryButton: { marginTop: 10, minHeight: 48, borderRadius: 24, backgroundColor: colors.brandPrimary, paddingHorizontal: 22, alignItems: "center", justifyContent: "center" }, primaryButtonText: { color: colors.onBrandPrimary, fontSize: 14, fontWeight: "800" },
}));