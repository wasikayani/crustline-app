// src/components/dashboard/OrdersPanel.js
// Question 10 – Manager Dashboard › Incoming Orders.
// The manager moves each order forward (Pending → Preparing → Ready → Served)
// or cancels it.
// A2 Q7: each button sends PATCH /api/orders/:id/status with the manager's token.
// The server only allows forward moves (and Cancelled only from Pending), and the
// customer's tracking screen picks up the change on its next 10-second poll.

import { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, Alert, Linking, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useOrders } from '../../context/OrdersContext';
import { useTheme } from '../../context/ThemeContext';
import OrderStatusBadge from '../OrderStatusBadge';
import { ORDER_TYPES, getNextStatus, isFinalStatus } from '../../reducers/ordersReducer';
import { radius, spacing } from '../../theme/colors';

const CANCELLABLE = ['Pending']; // A2 Q7: same rule as the server
const NEXT_LABEL = { Preparing: 'Start preparing', Ready: 'Mark ready', Served: 'Mark served' };
const FILTERS = ['Active', 'Completed', 'All'];

import { formatMoney } from '../../config/regions'; // A3: money in the chosen country's currency
const timeOf = (ms) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export default function OrdersPanel() {
  const { orders, updateStatus } = useOrders();
  const [busyId, setBusyId] = useState(null); // order being saved (prevents double taps)
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [filter, setFilter] = useState('Active');

  const visible = useMemo(() => {
    if (filter === 'Active') return orders.filter((o) => !isFinalStatus(o.status));
    if (filter === 'Completed') return orders.filter((o) => isFinalStatus(o.status));
    return orders;
  }, [orders, filter]);

  // Sends the new status to the server; shows the server's message if it refuses
  const saveStatus = async (order, status) => {
    setBusyId(order.id);
    try {
      await updateStatus(order.id, status);
    } catch (err) {
      Alert.alert('Could not update order', err.message);
    } finally {
      setBusyId(null);
    }
  };

  const advance = (order) => {
    const next = getNextStatus(order.status);
    if (next) saveStatus(order, next);
  };

  const cancel = (order) =>
    Alert.alert(`Cancel ${order.code}?`, `${order.customerName} will see the order as cancelled.`, [
      { text: 'Keep', style: 'cancel' },
      { text: 'Cancel order', style: 'destructive', onPress: () => saveStatus(order, 'Cancelled') },
    ]);

  return (
    <View>
      <View style={styles.filters}>
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f}
            onPress={() => setFilter(f)}
            style={[styles.filter, filter === f && styles.filterActive]}
          >
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {visible.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="receipt-outline" size={34} color={colors.textMuted} />
          <Text style={styles.emptyText}>
            {filter === 'Active' ? 'No active orders right now.' : 'No orders here yet.'}
          </Text>
        </View>
      ) : (
        visible.map((order) => {
          const next = getNextStatus(order.status);
          const canAdvance = next && !isFinalStatus(order.status);
          return (
            <View key={order.id} style={styles.card}>
              <View style={styles.top}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.id}>
                    {order.code} <Text style={styles.time}>· {timeOf(order.timestamp)}</Text>
                  </Text>
                  <Text style={styles.customer}>{order.customerName}</Text>
                </View>
                <OrderStatusBadge status={order.status} />
              </View>

              <View style={styles.typeRow}>
                <Ionicons
                  name={order.type === ORDER_TYPES.DINE_IN ? 'restaurant-outline' : order.type === ORDER_TYPES.DELIVERY ? 'bicycle-outline' : 'bag-handle-outline'}
                  size={15}
                  color={colors.primaryText}
                />
                <Text style={styles.typeText}>
                  {order.type === ORDER_TYPES.DINE_IN
                    ? `Dine-in · Table ${order.tableNumber}`
                    : `${order.type === ORDER_TYPES.DELIVERY ? 'Delivery' : 'Pickup'} · ${order.pickupTime}`}
                </Text>
                <Text style={styles.total}>{formatMoney(order.total, order.region)}</Text>
              </View>

              {order.deliveryAddress ? (
                <View style={styles.addressRow}>
                  <Ionicons name="location-outline" size={15} color={colors.primaryText} />
                  <Text style={styles.addressText} selectable>{order.deliveryAddress}</Text>
                </View>
              ) : null}
              {order.contactPhone ? (
                <TouchableOpacity
                  style={styles.addressRow}
                  onPress={() => Linking.openURL(`tel:${order.contactPhone.replace(/[^\d+]/g, '')}`)}
                  accessibilityRole="link"
                  accessibilityLabel={`Call ${order.customerName}`}
                >
                  <Ionicons name="call-outline" size={15} color={colors.primaryText} />
                  <Text style={[styles.addressText, { color: colors.primaryText, fontWeight: '700' }]}>
                    {order.contactPhone}
                  </Text>
                </TouchableOpacity>
              ) : null}
              <View style={styles.addressRow}>
                <Ionicons name="cash-outline" size={15} color={colors.primaryText} />
                <Text style={styles.addressText}>
                  {order.paymentMethod === 'Online'
                    ? `${order.paymentStatus === 'Paid' ? 'Online · PAID' : order.paymentStatus === 'Failed' ? 'Online · payment failed, do not start' : 'Online · waiting for payment, do not start'} · ${formatMoney(order.total, order.region)}`
                    : `${order.type === ORDER_TYPES.DELIVERY ? 'Cash on delivery' : 'Pay at the counter'} · ${formatMoney(order.total, order.region)} to collect`}
                </Text>
              </View>

              {order.items.map((i) => (
                <Text key={i.id} style={styles.item}>
                  {i.quantity}× {i.name}
                  {i.note ? <Text style={styles.note}>  “{i.note}”</Text> : null}
                </Text>
              ))}

              {(canAdvance || CANCELLABLE.includes(order.status)) && (
                <View style={[styles.actions, busyId === order.id && { opacity: 0.5 }]}>
                  {CANCELLABLE.includes(order.status) && (
                    <TouchableOpacity
                      style={styles.ghostBtn}
                      onPress={() => cancel(order)}
                      disabled={busyId === order.id}
                    >
                      <Text style={styles.ghostText}>Cancel</Text>
                    </TouchableOpacity>
                  )}
                  {canAdvance && (
                    <TouchableOpacity
                      style={styles.primaryBtn}
                      onPress={() => advance(order)}
                      disabled={busyId === order.id}
                      accessibilityLabel={`${NEXT_LABEL[next]} ${order.code}`}
                    >
                      <Text style={styles.primaryText}>{NEXT_LABEL[next]}</Text>
                      <Ionicons name="arrow-forward" size={16} color={colors.onPrimary} />
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          );
        })
      )}
    </View>
  );
}

export const createPanelStyles = (colors) => ({
  filters: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  filter: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: { fontWeight: '700', color: colors.text, fontSize: 13 },
  filterTextActive: { color: colors.onPrimary },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 14,
    marginBottom: 12,
    shadowColor: colors.shadow,
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  empty: { alignItems: 'center', paddingVertical: 36, gap: 8 },
  emptyText: { color: colors.textMuted, fontWeight: '600' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 12 },
  ghostBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  ghostText: { fontWeight: '800', color: colors.error },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  primaryText: { fontWeight: '800', color: colors.onPrimary },
});

const createStyles = (colors) =>
  StyleSheet.create({
    ...createPanelStyles(colors),
    top: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
    id: { fontSize: 16, fontWeight: '800', color: colors.text },
    time: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
    customer: { fontSize: 13.5, color: colors.textMuted, marginTop: 1 },
    typeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 10,
      marginBottom: 6,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.divider,
    },
    typeText: { flex: 1, fontSize: 13.5, fontWeight: '700', color: colors.text },
    addressRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 6, marginBottom: 4 },
    addressText: { flex: 1, fontSize: 13.5, lineHeight: 19, color: colors.text },
    total: { fontSize: 15, fontWeight: '800', color: colors.primaryText },
    item: { fontSize: 13.5, color: colors.text, marginTop: 2 },
    note: { fontStyle: 'italic', color: colors.textMuted },
    spacer: { height: spacing.sm },
  });
