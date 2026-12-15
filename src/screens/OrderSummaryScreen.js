// src/screens/OrderSummaryScreen.js
// Question 8 – Order Summary (hook: useMemo)
//
// Calculates subtotal, promo discount, service charge, sales tax and grand total.
// The rates are NAMED CONSTANTS (no "magic numbers" hidden in the maths), and the
// whole calculation is wrapped in useMemo that depends ONLY on the cart items and
// the discount percent – so it is recalculated only when the cart really changes,
// not on every render (e.g. when the theme changes).
//
// Question 10 – Place order: the customer chooses Pickup or Delivery (pick a time;
// Delivery also needs an address) or Dine-in (pick a table). The cart is cleared and the app opens the
// live Order Tracking screen.
//
// Assignment 2 – Q7: the order is sent to the server (POST /api/orders).
//   - The app sends only dish ids, quantities, notes, type, table / pickup time
//     and promo code. The SERVER reads the real prices and calculates the bill
//     (the numbers on this screen are a preview with the same formula).
//   - The tables come from GET /api/tables (useApi); "In use" comes from the server.
//   - A1 checks (table / pickup time chosen) still run here first.
//   - Server errors (dish switched off, table taken = 409 …) are shown on screen.

import { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  TextInput,
  Linking,
} from 'react-native';
import SmartImage from '../components/SmartImage';
import { request } from '../api/client';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import SuccessModal, { SUCCESS_DURATION } from '../components/SuccessModal';
import { useCart } from '../context/CartContext';
import { useOrders } from '../context/OrdersContext';
import { CART_ACTIONS } from '../reducers/cartReducer';
import { ORDER_TYPES } from '../reducers/ordersReducer';
import useApi from '../hooks/useApi';
import { useTheme } from '../context/ThemeContext';
import { radius, spacing } from '../theme/colors';
import { calculateBill } from '../utils/orderTotals';
import { useRegion } from '../context/RegionContext';
import { formatPhone } from '../config/regions';

// Named rates and the pure calculation live in src/utils/orderTotals.js
// (shared with Q10 and covered by Jest tests).
import { formatPrice } from '../config/regions'; // A3: money in the chosen country's currency

// Pickup / Delivery time choices: minutes from now (rounded up to the next 5 minutes)
const PICKUP_OPTIONS = [20, 30, 45, 60];
const pad = (n) => String(n).padStart(2, '0');
function getPickupTimes(now = new Date()) {
  const base = new Date(now);
  base.setSeconds(0, 0);
  base.setMinutes(Math.ceil(base.getMinutes() / 5) * 5);
  return PICKUP_OPTIONS.map((minutes) => {
    const t = new Date(base.getTime() + minutes * 60000);
    return { minutes, time: `${pad(t.getHours())}:${pad(t.getMinutes())}` };
  });
}

export default function OrderSummaryScreen({ navigation }) {
  const { state, dispatch: cartDispatch } = useCart();
  const { placeOrder: sendOrder } = useOrders();
  // A2 Q7: real tables from the server, each with inUse true/false
  const { data: tablesData, refetch: refetchTables } = useApi('/api/tables');
  const tables = useMemo(() => tablesData ?? [], [tablesData]);
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { items, promoCode, discountPercent } = state;
  const { region } = useRegion(); // A3: currency, tax and phone format of the chosen country

  // Q10 checkout state
  const [orderType, setOrderType] = useState(ORDER_TYPES.TAKEAWAY); // A3: Pickup is the default
  const [tableId, setTableId] = useState(null);
  const [pickupTime, setPickupTime] = useState(null);
  const [address, setAddress] = useState(''); // A3: Delivery address
  const [phone, setPhone] = useState(''); // A3: so the driver can call
  const [checkoutError, setCheckoutError] = useState(null);
  const [placedOrder, setPlacedOrder] = useState(null); // { id, code } after the server saved it
  const [isPlacing, setIsPlacing] = useState(false);
  const [payMethod, setPayMethod] = useState('Cash'); // A3: 'Cash' or 'Online' (Safepay, Pakistan only)
  const canPayOnline = region.code === 'PK';
  const placedOrderId = placedOrder?.id ?? null;
  const [pickupTimes] = useState(() => getPickupTimes()); // calculated once per visit

  // useMemo: recalculate ONLY when items or discountPercent change.
  // A2 Q7: calculateBill rounds like the server, so this preview = the saved bill.
  const totals = useMemo(() => calculateBill(items, discountPercent, region), [items, discountPercent, region]);

  // Tables that already have an active dine-in order are shown as "In use" (from the server)
  const busyTableIds = useMemo(() => tables.filter((t) => t.inUse).map((t) => t.id), [tables]);

  const chooseType = (type) => {
    setOrderType(type);
    setCheckoutError(null);
  };

  const placeOrder = async () => {
    if (orderType === ORDER_TYPES.DINE_IN && !tableId) {
      setCheckoutError('Please choose your table.');
      return;
    }
    if (orderType === ORDER_TYPES.DELIVERY && address.trim().length < 5) {
      setCheckoutError('Please enter your delivery address.');
      return;
    }
    if (orderType === ORDER_TYPES.DELIVERY && !region.phoneRegex.test(phone)) {
      setCheckoutError(`Please enter a phone number like ${region.phoneExample}.`);
      return;
    }
    if (orderType !== ORDER_TYPES.DINE_IN && !pickupTime) {
      setCheckoutError(orderType === ORDER_TYPES.DELIVERY ? 'Please choose a delivery time.' : 'Please choose a pickup time.');
      return;
    }
    setIsPlacing(true);
    setCheckoutError(null);
    try {
      // Only ids + quantities – NO prices or totals (the server works those out)
      const order = await sendOrder({
        items: items.map((i) => ({ menuItem: i.id, quantity: i.quantity, note: i.note })),
        type: orderType,
        table: orderType === ORDER_TYPES.DINE_IN ? tableId : null,
        pickupTime: orderType !== ORDER_TYPES.DINE_IN ? pickupTime : null,
        deliveryAddress: orderType === ORDER_TYPES.DELIVERY ? address.trim() : null,
        contactPhone: orderType === ORDER_TYPES.DELIVERY ? phone : null,
        paymentMethod: canPayOnline ? payMethod : 'Cash',
        promoCode,
      });
      // A3: online payment -> ask the server for a Safepay checkout link and open it
      if (canPayOnline && payMethod === 'Online') {
        const { url } = await request('/api/payments/checkout', { method: 'POST', body: { orderId: order.id } });
        await Linking.openURL(url);
      }
      setPlacedOrder({ id: order.id, code: order.code, online: canPayOnline && payMethod === 'Online' }); // shows the success popup
    } catch (err) {
      setCheckoutError(err.message); // e.g. "Table 3 is in use" or "Classic Fries is not available"
      refetchTables({ silent: true }); // refresh the "In use" labels
    } finally {
      setIsPlacing(false);
    }
  };

  // After the success popup: empty the cart and open live tracking.
  // Cleanup clears the timer if the screen closes early.
  useEffect(() => {
    if (!placedOrderId) return undefined;
    const timerId = setTimeout(() => {
      cartDispatch({ type: CART_ACTIONS.CLEAR_CART });
      navigation.navigate('OrdersTab', {
        screen: 'OrderTracking',
        params: { orderId: placedOrderId },
        initial: false, // so "back" goes to My Orders
      });
      navigation.popToTop(); // Cart tab starts fresh next time
    }, SUCCESS_DURATION);
    return () => clearTimeout(timerId);
  }, [placedOrderId, cartDispatch, navigation]);

  if (items.length === 0 && !placedOrderId) {
    return (
      <View style={styles.emptyWrap}>
        <StatusBar style="light" />
        <Ionicons name="receipt-outline" size={46} color={colors.primaryText} />
        <Text style={styles.emptyTitle}>Nothing to summarise</Text>
        <TouchableOpacity style={styles.linkButton} onPress={() => navigation.goBack()}>
          <Text style={styles.linkText}>Back to cart</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const rows = [
    { label: `Subtotal (${totals.itemCount} items)`, value: formatPrice(totals.subtotal) },
    ...(discountPercent > 0
      ? [
          {
            label: `Promo ${promoCode} (${discountPercent}%)`,
            value: `− ${formatPrice(totals.discount)}`,
            color: colors.success,
          },
        ]
      : []),
    ...(orderType === ORDER_TYPES.DELIVERY ? [{ label: 'Delivery', value: 'Free' }] : []),
    // A3: USA adds sales tax; UK shows the VAT already inside the prices; Pakistan: none
    ...(region.taxRate > 0
      ? [{ label: region.taxLabel, value: formatPrice(totals.salesTax), muted: region.taxIncluded }]
      : []),
  ];

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.content}>
        {/* Items */}
        <Text style={styles.sectionTitle}>Your order</Text>
        <View style={styles.card}>
          {items.map((item, index) => (
            <View key={item.id} style={[styles.itemRow, index > 0 && styles.itemBorder]}>
              <SmartImage uri={item.image} width={46} style={styles.thumb} />
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName} numberOfLines={1}>
                  {item.quantity} × {item.name}
                </Text>
                {item.note ? (
                  <Text style={styles.itemNote} numberOfLines={2}>
                    “{item.note}”
                  </Text>
                ) : null}
              </View>
              <Text style={styles.itemPrice}>{formatPrice(item.price * item.quantity)}</Text>
            </View>
          ))}
        </View>

        {/* Q10: order type */}
        <Text style={styles.sectionTitle}>How would you like it?</Text>
        <View style={styles.card}>
          <View style={styles.segment}>
            {[
              { type: ORDER_TYPES.TAKEAWAY, label: 'Pickup', icon: 'bag-handle-outline', sub: 'Skip the line' },
              { type: ORDER_TYPES.DELIVERY, label: 'Delivery', icon: 'bicycle-outline', sub: 'To your door' },
              { type: ORDER_TYPES.DINE_IN, label: 'Dine-in', icon: 'restaurant-outline', sub: 'Eat with us' },
            ].map((opt) => {
              const active = orderType === opt.type;
              return (
                <TouchableOpacity
                  key={opt.type}
                  style={[styles.segmentItem, active && styles.segmentItemActive]}
                  onPress={() => chooseType(opt.type)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Ionicons
                    name={opt.icon}
                    size={22}
                    color={active ? colors.onPrimary : colors.primaryText}
                  />
                  <Text style={[styles.segmentLabel, active && styles.segmentLabelActive]}>
                    {opt.label}
                  </Text>
                  <Text style={[styles.segmentSub, active && styles.segmentSubActive]}>
                    {opt.sub}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {orderType === ORDER_TYPES.DINE_IN ? (
            <>
              <Text style={styles.pickLabel}>Choose your table</Text>
              <View style={styles.chipWrap}>
                {tables.length === 0 && <ActivityIndicator color={colors.primaryText} />}
                {tables.map((t) => {
                  const busy = busyTableIds.includes(t.id);
                  const active = tableId === t.id;
                  return (
                    <TouchableOpacity
                      key={t.id}
                      disabled={busy}
                      onPress={() => {
                        setTableId(t.id);
                        setCheckoutError(null);
                      }}
                      style={[styles.chip, active && styles.chipActive, busy && styles.chipBusy]}
                      accessibilityLabel={`Table ${t.number}${busy ? ' in use' : ''}`}
                    >
                      <Text style={[styles.chipTitle, active && styles.chipTextActive]}>
                        Table {t.number}
                      </Text>
                      <Text style={[styles.chipSub, active && styles.chipTextActive]}>
                        {busy ? 'In use' : `${t.seats} seats`}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          ) : (
            <>
              {orderType === ORDER_TYPES.DELIVERY ? (
                <>
                  <Text style={styles.pickLabel}>Delivery address</Text>
                  <TextInput
                    style={styles.addressInput}
                    value={address}
                    onChangeText={(t) => {
                      setAddress(t);
                      setCheckoutError(null);
                    }}
                    placeholder="Street, apartment, city"
                    placeholderTextColor={colors.textMuted}
                    maxLength={200}
                    accessibilityLabel="Delivery address"
                  />
                  <Text style={styles.pickLabel}>Phone number (for the driver)</Text>
                  <TextInput
                    style={styles.addressInput}
                    value={phone}
                    onChangeText={(t) => {
                      setPhone(formatPhone(t, region.code));
                      setCheckoutError(null);
                    }}
                    placeholder={region.phoneExample}
                    placeholderTextColor={colors.textMuted}
                    keyboardType="phone-pad"
                    accessibilityLabel="Phone number"
                  />
                </>
              ) : null}
              <Text style={styles.pickLabel}>
                {orderType === ORDER_TYPES.DELIVERY ? 'Delivery time' : 'Pickup time'}
              </Text>
              <View style={styles.chipWrap}>
                {pickupTimes.map((p) => {
                  const active = pickupTime === p.time;
                  return (
                    <TouchableOpacity
                      key={p.time}
                      onPress={() => {
                        setPickupTime(p.time);
                        setCheckoutError(null);
                      }}
                      style={[styles.chip, active && styles.chipActive]}
                      accessibilityLabel={`Pickup at ${p.time}`}
                    >
                      <Text style={[styles.chipTitle, active && styles.chipTextActive]}>
                        {p.time}
                      </Text>
                      <Text style={[styles.chipSub, active && styles.chipTextActive]}>
                        in {p.minutes} min
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}
          {checkoutError ? (
            <View style={styles.errorRow}>
              <Ionicons name="alert-circle" size={16} color={colors.error} />
              <Text style={styles.errorText}>{checkoutError}</Text>
            </View>
          ) : null}
        </View>

        {/* A3: payment method */}
        <Text style={styles.sectionTitle}>Payment</Text>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.payRow}
            onPress={() => setPayMethod('Cash')}
            accessibilityRole="radio"
            accessibilityState={{ selected: payMethod === 'Cash' || !canPayOnline }}
          >
            <Ionicons
              name={payMethod === 'Cash' || !canPayOnline ? 'radio-button-on' : 'radio-button-off'}
              size={20}
              color={colors.primaryText}
            />
            <Ionicons name="cash-outline" size={20} color={colors.text} />
            <Text style={styles.payLabel}>
              {orderType === ORDER_TYPES.DELIVERY ? 'Cash on delivery' : 'Pay at the counter'}
            </Text>
          </TouchableOpacity>
          {canPayOnline ? (
            <TouchableOpacity
              style={styles.payRow}
              onPress={() => setPayMethod('Online')}
              accessibilityRole="radio"
              accessibilityState={{ selected: payMethod === 'Online' }}
            >
              <Ionicons
                name={payMethod === 'Online' ? 'radio-button-on' : 'radio-button-off'}
                size={20}
                color={colors.primaryText}
              />
              <Ionicons name="card-outline" size={20} color={colors.text} />
              <Text style={styles.payLabel}>Pay online (card / wallet)</Text>
              <Text style={styles.soonTag}>Safepay test</Text>
            </TouchableOpacity>
          ) : (
            <View style={[styles.payRow, styles.payDisabled]} accessibilityState={{ disabled: true }}>
              <Ionicons name="radio-button-off" size={20} color={colors.textMuted} />
              <Ionicons name="card-outline" size={20} color={colors.textMuted} />
              <Text style={[styles.payLabel, { color: colors.textMuted }]}>Card / online payment</Text>
              <Text style={styles.soonTag}>Coming soon</Text>
            </View>
          )}
        </View>

        {/* Bill */}
        <Text style={styles.sectionTitle}>Bill details</Text>
        <View style={styles.card}>
          {rows.map((r) => (
            <View key={r.label} style={styles.billRow}>
              <Text style={styles.billLabel}>{r.label}</Text>
              <Text style={[styles.billValue, r.color && { color: r.color }, r.muted && { color: colors.textMuted }]}>
                {r.value}
              </Text>
            </View>
          ))}
          <View style={[styles.billRow, styles.grandRow]}>
            <Text style={styles.grandLabel}>Grand total</Text>
            <Text style={styles.grandValue}>{formatPrice(totals.grandTotal)}</Text>
          </View>
        </View>

        <View style={styles.infoBox}>
          <Ionicons name="information-circle-outline" size={18} color={colors.textMuted} />
          <Text style={styles.infoText}>
            {region.taxIncluded
              ? `Prices include tax. The final bill is worked out by the restaurant from the current menu prices.`
              : `Sales tax is added after your promo discount. The final bill is worked out by the restaurant from the current menu prices.`}
          </Text>
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <View>
          <Text style={styles.bottomLabel}>Grand total</Text>
          <Text style={styles.bottomTotal}>{formatPrice(totals.grandTotal)}</Text>
        </View>
        <TouchableOpacity
          style={styles.placeButton}
          onPress={placeOrder}
          activeOpacity={0.85}
          disabled={Boolean(placedOrderId) || isPlacing}
        >
          {isPlacing ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <>
              <Text style={styles.placeText}>Place order</Text>
              <Ionicons name="checkmark-circle" size={19} color={colors.onPrimary} />
            </>
          )}
        </TouchableOpacity>
      </View>

      <SuccessModal
        visible={Boolean(placedOrderId)}
        icon="receipt"
        title={placedOrder?.online ? 'Finish your payment' : 'Order placed!'}
        message={
          placedOrder?.online
            ? `Order ${placedOrder?.code ?? ''} is confirmed once Safepay receives your payment.`
            : `Order ${placedOrder?.code ?? ''} was sent to the kitchen.`
        }
      />
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    payRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, minHeight: 44 },
    payDisabled: { opacity: 0.7 },
    payLabel: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.text },
    soonTag: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.primaryText,
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
      overflow: 'hidden',
    },
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.md, paddingBottom: 30 },
    sectionTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      marginTop: 8,
      marginBottom: 8,
      marginLeft: 4,
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      paddingHorizontal: spacing.md,
      paddingVertical: 6,
      marginBottom: spacing.md,
    },
    itemRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
    itemBorder: { borderTopWidth: 1, borderTopColor: colors.divider },
    thumb: { width: 46, height: 46, borderRadius: 10, backgroundColor: colors.muted },
    itemName: { fontSize: 15, fontWeight: '700', color: colors.text },
    itemNote: { fontSize: 12.5, color: colors.textMuted, fontStyle: 'italic', marginTop: 2 },
    itemPrice: { fontSize: 15, fontWeight: '800', color: colors.text },
    billRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
    billLabel: { color: colors.textMuted, fontSize: 14.5 },
    billValue: { color: colors.text, fontSize: 14.5, fontWeight: '700' },
    grandRow: { borderTopWidth: 1, borderTopColor: colors.divider, marginTop: 4, paddingTop: 12 },
    grandLabel: { color: colors.text, fontSize: 17, fontWeight: '800' },
    grandValue: { color: colors.primaryText, fontSize: 19, fontWeight: '800' },
    infoBox: { flexDirection: 'row', gap: 8, paddingHorizontal: 6 },
    segment: { flexDirection: 'row', gap: 10, paddingTop: 8 },
    segmentItem: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 12,
      borderRadius: radius.md,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.background,
      gap: 2,
    },
    segmentItemActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    segmentLabel: { fontSize: 15, fontWeight: '800', color: colors.text, marginTop: 4 },
    segmentLabelActive: { color: colors.onPrimary },
    segmentSub: { fontSize: 12, color: colors.textMuted },
    segmentSubActive: { color: colors.onPrimary, opacity: 0.85 },
    pickLabel: { fontSize: 13.5, fontWeight: '800', color: colors.text, marginTop: 14, marginBottom: 8 },
    chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 10 },
    addressInput: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      backgroundColor: colors.card,
      color: colors.text,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 15,
    },
    chip: {
      width: '23%',
      flexGrow: 1,
      alignItems: 'center',
      paddingVertical: 9,
      borderRadius: radius.md,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    chipActive: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
    chipBusy: { opacity: 0.4 },
    chipTitle: { fontSize: 13.5, fontWeight: '800', color: colors.text },
    chipSub: { fontSize: 11.5, color: colors.textMuted, marginTop: 1 },
    chipTextActive: { color: colors.primaryText },
    errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingBottom: 10 },
    errorText: { color: colors.error, fontWeight: '700', fontSize: 13 },
    infoText: { flex: 1, color: colors.textMuted, fontSize: 12.5, lineHeight: 18 },
    bottomBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.card,
      paddingHorizontal: spacing.md,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    bottomLabel: { color: colors.textMuted, fontSize: 12 },
    bottomTotal: { color: colors.text, fontSize: 19, fontWeight: '800' },
    placeButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.primary,
      paddingHorizontal: 24,
      paddingVertical: 14,
      borderRadius: radius.pill,
    },
    placeText: { color: colors.onPrimary, fontWeight: '800', fontSize: 16 },
    emptyWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.background,
      gap: 10,
    },
    emptyTitle: { fontSize: 19, fontWeight: '800', color: colors.text },
    linkButton: { padding: 8 },
    linkText: { color: colors.primaryText, fontWeight: '800' },
  });
