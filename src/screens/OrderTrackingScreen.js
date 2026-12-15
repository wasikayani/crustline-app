// src/screens/OrderTrackingScreen.js
// Question 10 (A1) – live Order Tracking (hooks: useEffect + setInterval, useState, useContext)
//
// Assignment 2 – Q7: the fake kitchen timer was removed. The REAL status now comes
// from the server: the manager moves the order forward in the Dashboard
// (PATCH /api/orders/:id/status), and this screen asks the server for the latest
// data every 10 seconds ("polling"):
//
//   Pending ──► Preparing ──► Ready ──► Served        (Cancelled only while Pending)
//
// HOW IT WORKS
//  - useEffect starts ONE setInterval while the order is still active.
//  - Every 10 s it calls refetch() from OrdersContext = GET /api/orders/my.
//  - The new status appears automatically (progress bar, badge, times).
//  - Cleanup: clearInterval when the screen closes or the order becomes final
//    (Served / Cancelled), so no request keeps running in the background.
//  - Polling is simple and works everywhere; the downside is up to 10 s delay
//    and repeated requests (WebSockets / push would be "real time").

import { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, Animated, StyleSheet, Linking, AppState, ActivityIndicator } from 'react-native';
import SmartImage from '../components/SmartImage';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useOrders } from '../context/OrdersContext';
import { useTheme } from '../context/ThemeContext';
import OrderStatusBadge, { STATUS_META } from '../components/OrderStatusBadge';
import { ORDER_STATUSES, ORDER_TYPES, isFinalStatus, statusIndex } from '../reducers/ordersReducer';
import { radius, spacing } from '../theme/colors';

const POLL_MS = 10000; // ask the server every 10 seconds
import { request } from '../api/client';
import { formatMoney } from '../config/regions'; // A3: money in the chosen country's currency
const pad = (n) => String(n).padStart(2, '0');
const formatTime = (ms, withSeconds = false) => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}${withSeconds ? `:${pad(d.getSeconds())}` : ''}`;
};

export default function OrderTrackingScreen({ route, navigation }) {
  const { orderId } = route.params;
  const { orders, refetch, cancelOrder } = useOrders();
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const order = orders.find((o) => o.id === orderId);
  const status = order?.status;
  const isActive = Boolean(order) && !isFinalStatus(status);

  // When the screen last got fresh data from the server
  const [lastUpdated, setLastUpdated] = useState(Date.now());

  // ---------------- setInterval: poll GET /api/orders/my every 10 s ----------------
  useEffect(() => {
    if (!isActive) return undefined; // Served / Cancelled -> nothing will change, no polling

    const poll = async () => {
      const ok = await refetch({ silent: true }); // keeps the screen visible while loading
      if (ok) setLastUpdated(Date.now());
    };
    poll(); // once immediately when the screen opens
    const intervalId = setInterval(poll, POLL_MS);

    return () => clearInterval(intervalId); // cleanup
  }, [isActive, refetch]);

  // A3: online payment. Coming back from Safepay's page -> check the payment at once.
  const [payBusy, setPayBusy] = useState(false);
  const needsPayment =
    Boolean(order) && order.paymentMethod === 'Online' && order.paymentStatus !== 'Paid' && status !== 'Cancelled';
  useEffect(() => {
    if (!needsPayment) return undefined;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refetch({ silent: true });
    });
    return () => sub.remove();
  }, [needsPayment, refetch]);

  const payAgain = async () => {
    setPayBusy(true);
    try {
      const { url } = await request('/api/payments/checkout', { method: 'POST', body: { orderId } });
      await Linking.openURL(url);
    } catch (err) {
      Alert.alert('Could not open the payment', err.message);
    } finally {
      setPayBusy(false);
    }
  };

  const payCash = async () => {
    setPayBusy(true);
    try {
      await request(`/api/payments/cash/${orderId}`, { method: 'POST' });
      await refetch({ silent: true });
    } catch (err) {
      await refetch({ silent: true });
      Alert.alert('Could not change the payment', err.message);
    } finally {
      setPayBusy(false);
    }
  };

  // Smoothly animated progress bar (0 -> 1 across the 4 steps)
  const [progress] = useState(() => new Animated.Value(0));
  const [pulse] = useState(() => new Animated.Value(1));
  const stepIndex = Math.max(0, statusIndex(status));

  useEffect(() => {
    Animated.timing(progress, {
      toValue: stepIndex / (ORDER_STATUSES.length - 1),
      duration: 500,
      useNativeDriver: false, // width cannot use the native driver
    }).start();
  }, [stepIndex, progress]);

  // Gentle pulse on the status icon while the order is active
  useEffect(() => {
    if (!isActive) {
      pulse.setValue(1);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.08, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [isActive, pulse]);

  if (!order) {
    return (
      <View style={styles.emptyWrap}>
        <Ionicons name="search-outline" size={40} color={colors.textMuted} />
        <Text style={styles.emptyTitle}>Order not found</Text>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.link}>Back to my orders</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const meta = STATUS_META[status];
  const statusColor = colors[meta.colorKey];
  const isCancelled = status === 'Cancelled';
  const canCancel = status === 'Pending'; // A2 Q7 rule (the server checks it too)
  // Time each step was reached (from the server's history)
  const reachedAt = (s) => order.history.find((h) => h.status === s)?.at;
  const readyText =
    order.type === ORDER_TYPES.DELIVERY
      ? 'Our driver is on the way to you.'
      : order.type === ORDER_TYPES.TAKEAWAY
        ? 'Collect it at the counter.'
        : 'A server is bringing it to your table.';

  const confirmCancel = () =>
    Alert.alert('Cancel this order?', 'The kitchen will stop preparing it.', [
      { text: 'Keep order', style: 'cancel' },
      {
        text: 'Cancel order',
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelOrder(order.id); // PATCH /api/orders/:id/cancel
          } catch (err) {
            Alert.alert('Could not cancel', err.message); // e.g. kitchen already started
          }
        },
      },
    ]);

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.content}>
        {/* Status hero */}
        <View style={styles.hero}>
          <Animated.View
            style={[styles.heroIcon, { backgroundColor: statusColor, transform: [{ scale: pulse }] }]}
          >
            <Ionicons name={meta.icon} size={40} color={colors.white} />
          </Animated.View>
          <Text style={styles.heroTitle}>{needsPayment ? 'Waiting for payment' : meta.title}</Text>
          <Text style={styles.heroSub}>
            {needsPayment
              ? 'Your order goes to the kitchen as soon as Safepay confirms your payment.'
              : status === 'Ready'
                ? readyText
                : meta.sub}
          </Text>

          <View style={styles.timerRow}>
            <View style={styles.timerBox}>
              <Text style={styles.timerValue}>{formatTime(order.timestamp)}</Text>
              <Text style={styles.timerLabel}>placed at</Text>
            </View>
            <View style={styles.timerBox}>
              <Text style={styles.timerValue}>{formatTime(lastUpdated, true)}</Text>
              <Text style={styles.timerLabel}>
                {isActive ? 'updated · every 10 s' : 'last updated'}
              </Text>
            </View>
          </View>
        </View>

        {/* Step progress */}
        {!isCancelled && (
          <View style={styles.card}>
            <View style={styles.track}>
              <Animated.View
                style={[
                  styles.trackFill,
                  { width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) },
                ]}
              />
            </View>
            <View style={styles.steps}>
              {ORDER_STATUSES.map((s, i) => {
                const done = i <= stepIndex;
                const current = i === stepIndex;
                return (
                  <View key={s} style={styles.step}>
                    <View
                      style={[
                        styles.stepDot,
                        done && styles.stepDotDone,
                        current && styles.stepDotCurrent,
                      ]}
                    >
                      <Ionicons
                        name={done ? 'checkmark' : STATUS_META[s].icon}
                        size={15}
                        color={done ? colors.onPrimary : colors.textMuted}
                      />
                    </View>
                    <Text style={[styles.stepLabel, done && styles.stepLabelDone]}>{s}</Text>
                    <Text style={styles.stepTime}>
                      {reachedAt(s) ? formatTime(reachedAt(s)) : '–'}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* A3: online payment not received yet -> pay again or pay cash */}
        {needsPayment && (
          <View style={[styles.card, styles.payCard]}>
            <View style={styles.payHead}>
              <Ionicons name="alert-circle" size={22} color={colors.error} />
              <Text style={styles.payTitle}>
                {order.paymentStatus === 'Failed' ? 'Your payment was not successful' : 'We have not received your payment'}
              </Text>
            </View>
            <Text style={styles.payText}>
              {`Pay online again, or pay cash ${order.type === ORDER_TYPES.DELIVERY ? 'on delivery' : 'at the counter'} instead.`}
            </Text>
            {payBusy ? (
              <ActivityIndicator color={colors.primary} style={{ marginTop: 12 }} />
            ) : (
              <View style={styles.payButtons}>
                <TouchableOpacity style={[styles.primaryButton, { flex: 1 }]} onPress={payAgain} accessibilityRole="button">
                  <Text style={styles.primaryButtonText}>Pay online</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.cashButton, { flex: 1 }]} onPress={payCash} accessibilityRole="button">
                  <Text style={styles.cashText}>Pay cash instead</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* Order details */}
        <View style={styles.card}>
          <View style={styles.detailHeader}>
            <View>
              <Text style={styles.orderId}>Order {order.code}</Text>
              <Text style={styles.orderMeta}>
                {order.type === ORDER_TYPES.DINE_IN
                  ? `Dine-in · Table ${order.tableNumber}`
                  : `${order.type === ORDER_TYPES.DELIVERY ? 'Delivery' : 'Pickup'} · ${order.pickupTime}`}
              </Text>
              {order.deliveryAddress ? (
                <Text style={styles.orderMeta}>To: {order.deliveryAddress}</Text>
              ) : null}
              <Text style={styles.orderMeta}>
                {order.paymentMethod === 'Online'
                  ? `Online · ${order.paymentStatus === 'Paid' ? 'Paid' : order.paymentStatus === 'Failed' ? 'Payment failed' : 'Awaiting payment'}`
                  : order.type === ORDER_TYPES.DELIVERY ? 'Cash on delivery' : 'Pay at the counter'}
              </Text>
            </View>
            <OrderStatusBadge status={status} />
          </View>

          {order.items.map((item) => (
            <View key={item.id} style={styles.itemRow}>
              {item.image ? <SmartImage uri={item.image} width={40} style={styles.thumb} /> : null}
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName} numberOfLines={1}>
                  {item.quantity} × {item.name}
                </Text>
                {item.note ? <Text style={styles.itemNote}>“{item.note}”</Text> : null}
              </View>
              <Text style={styles.itemPrice}>{formatMoney(item.price * item.quantity, order.region)}</Text>
            </View>
          ))}

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Grand total</Text>
            <Text style={styles.totalValue}>{formatMoney(order.total, order.region)}</Text>
          </View>
        </View>

        {canCancel && (
          <TouchableOpacity style={styles.cancelButton} onPress={confirmCancel}>
            <Ionicons name="close-circle-outline" size={18} color={colors.error} />
            <Text style={styles.cancelText}>Cancel order</Text>
          </TouchableOpacity>
        )}

        {!isActive && (
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => navigation.getParent()?.navigate('MenuTab')}
          >
            <Text style={styles.primaryButtonText}>Order something else</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (colors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.md, paddingBottom: 40 },
    hero: {
      alignItems: 'center',
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      paddingVertical: 24,
      paddingHorizontal: spacing.md,
      marginBottom: spacing.md,
    },
    heroIcon: {
      width: 84,
      height: 84,
      borderRadius: 42,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 14,
    },
    heroTitle: { fontSize: 23, fontWeight: '800', color: colors.text },
    heroSub: { fontSize: 14.5, color: colors.textMuted, marginTop: 4, textAlign: 'center' },
    timerRow: { flexDirection: 'row', gap: 12, marginTop: 18 },
    timerBox: {
      minWidth: 110,
      alignItems: 'center',
      backgroundColor: colors.background,
      borderRadius: radius.md,
      paddingVertical: 10,
      paddingHorizontal: 14,
    },
    timerValue: { fontSize: 24, fontWeight: '800', color: colors.primaryText, fontVariant: ['tabular-nums'] },
    timerLabel: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
    card: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: spacing.md,
      marginBottom: spacing.md,
    },
    track: {
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.muted,
      overflow: 'hidden',
      marginHorizontal: 35,
      marginTop: 14,
      marginBottom: -20,
    },
    trackFill: { height: 6, backgroundColor: colors.primary },
    steps: { flexDirection: 'row', justifyContent: 'space-between' },
    step: { alignItems: 'center', width: 70 },
    stepDot: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.card,
      borderWidth: 2,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepDotDone: { backgroundColor: colors.primary, borderColor: colors.primary },
    stepDotCurrent: { borderColor: colors.primarySoft, borderWidth: 4 },
    stepLabel: { fontSize: 12.5, fontWeight: '700', color: colors.textMuted, marginTop: 6 },
    stepLabelDone: { color: colors.text },
    stepTime: { fontSize: 11, color: colors.textMuted },
    detailHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 8,
    },
    orderId: { fontSize: 16.5, fontWeight: '800', color: colors.text },
    orderMeta: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
    itemRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 8,
      borderTopWidth: 1,
      borderTopColor: colors.divider,
    },
    thumb: { width: 40, height: 40, borderRadius: 8, backgroundColor: colors.muted },
    itemName: { fontSize: 14.5, fontWeight: '700', color: colors.text },
    itemNote: { fontSize: 12, color: colors.textMuted, fontStyle: 'italic' },
    itemPrice: { fontSize: 14.5, fontWeight: '800', color: colors.text },
    totalRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      borderTopWidth: 1,
      borderTopColor: colors.divider,
      paddingTop: 12,
      marginTop: 4,
    },
    totalLabel: { fontSize: 16, fontWeight: '800', color: colors.text },
    totalValue: { fontSize: 17, fontWeight: '800', color: colors.primaryText },
    cancelButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 14,
      borderRadius: radius.pill,
      borderWidth: 1.5,
      borderColor: colors.error,
    },
    cancelText: { color: colors.error, fontWeight: '800', fontSize: 15 },
    payCard: { backgroundColor: colors.errorSoft, borderColor: colors.error, borderWidth: 1 },
    payHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    payTitle: { flex: 1, fontSize: 15.5, fontWeight: '800', color: colors.text },
    payText: { fontSize: 13.5, color: colors.textMuted, marginTop: 6 },
    payButtons: { flexDirection: 'row', gap: 10, marginTop: 14 },
    cashButton: {
      alignItems: 'center',
      paddingVertical: 15,
      borderRadius: radius.pill,
      borderWidth: 1.5,
      borderColor: colors.primary,
      backgroundColor: colors.card,
    },
    cashText: { color: colors.primaryText, fontWeight: '800', fontSize: 15.5 },
    primaryButton: {
      alignItems: 'center',
      paddingVertical: 15,
      borderRadius: radius.pill,
      backgroundColor: colors.primary,
    },
    primaryButtonText: { color: colors.onPrimary, fontWeight: '800', fontSize: 15.5 },
    emptyWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      backgroundColor: colors.background,
    },
    emptyTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
    link: { color: colors.primaryText, fontWeight: '800' },
  });
