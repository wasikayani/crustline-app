// src/context/OrdersContext.js
// Question 10 (A1) – shared orders for the whole app (customer screens, tab badge, Dashboard).
//
// Assignment 2 – Q7: the orders now live in MongoDB. This context only keeps a COPY
// that is loaded from the server:
//   customer -> GET /api/orders/my     (only their own orders)
//   manager  -> GET /api/orders        (everyone's orders, managers only)
// and every change goes to the server first:
//   placeOrder   -> POST  /api/orders              (server calculates the total)
//   updateStatus -> PATCH /api/orders/:id/status   (manager; forward only)
//   cancelOrder  -> PATCH /api/orders/:id/cancel   (customer; only while Pending)
// The A1 useReducer + AsyncStorage version was removed (the reducer file is kept
// for its helper constants and the A1 unit tests).

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { request } from '../api/client';
import { useAuth } from './AuthContext';
import { useRegion } from './RegionContext';

const OrdersContext = createContext(null);

// Turns a server order into the shape the A1 screens already use
export function toAppOrder(o) {
  return {
    id: o._id, // used for API calls and navigation
    code: o.orderNumber, // short code shown to people, e.g. "CL-48213"
    userId: o.user?._id ?? o.user,
    customerName: o.user?.name ?? 'Customer',
    items: o.items.map((i) => ({
      id: i.menuItem,
      name: i.name,
      price: i.price,
      quantity: i.quantity,
      note: i.note,
      image: i.image,
    })),
    subtotal: o.subtotal,
    discount: o.discount,
    serviceCharge: o.serviceCharge,
    salesTax: o.salesTax,
    total: o.total,
    itemCount: o.items.reduce((sum, i) => sum + i.quantity, 0),
    promoCode: o.promoCode,
    type: o.type,
    tableId: o.table?._id ?? null,
    tableNumber: o.table?.number ?? null,
    pickupTime: o.pickupTime,
    deliveryAddress: o.deliveryAddress ?? null,
    contactPhone: o.contactPhone ?? null,
    paymentMethod: o.paymentMethod ?? 'Cash',
    paymentStatus: o.paymentStatus ?? 'Unpaid', // A3: Paid / Unpaid / Failed (online orders)
    region: o.region ?? 'US', // A3: shows the bill in the currency it was paid in
    taxIncluded: o.taxIncluded ?? false,
    status: o.status,
    timestamp: new Date(o.createdAt).getTime(),
    history: (o.history ?? []).map((h) => ({ status: h.status, at: new Date(h.at).getTime() })),
  };
}

export function OrdersProvider({ children }) {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Which list this user may load (null = logged out).
  // A3: the "?c=" part changes with the country, so the list reloads for the new country
  // (the server reads the country from the X-Region header; "c" itself is ignored).
  const { code: regionCode } = useRegion();
  const base = user ? (user.role === 'manager' ? '/api/orders' : '/api/orders/my') : null;
  const path = base && regionCode ? `${base}?c=${regionCode}` : base;
  // Remembers the current path, so an old answer that arrives after logout is ignored
  const pathRef = useRef(path);
  pathRef.current = path;

  // Load (or reload) the orders. silent = keep the old list on screen, no spinner.
  const refetch = useCallback(
    async ({ silent = false } = {}) => {
      if (!path) return false;
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const data = await request(path);
        if (pathRef.current === path) {
          setOrders(data.map(toAppOrder));
          setError(null);
        }
        return true;
      } catch (err) {
        if (!silent && pathRef.current === path) setError(err.message);
        return false;
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [path],
  );

  // Load when someone logs in, clear when they log out
  useEffect(() => {
    if (!path) {
      setOrders([]);
      return;
    }
    refetch();
  }, [path, refetch]);

  // Puts the server's updated copy of one order into the list
  const replaceOrder = (updated) =>
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));

  // These throw an Error with the server's message – the screens show it in an Alert
  const placeOrder = useCallback(async (body) => {
    const created = toAppOrder(await request('/api/orders', { method: 'POST', body }));
    setOrders((prev) => [created, ...prev]); // newest first
    return created;
  }, []);

  const updateStatus = useCallback(async (id, status) => {
    const updated = toAppOrder(
      await request(`/api/orders/${id}/status`, { method: 'PATCH', body: { status } }),
    );
    replaceOrder(updated);
    return updated;
  }, []);

  const cancelOrder = useCallback(async (id) => {
    const updated = toAppOrder(await request(`/api/orders/${id}/cancel`, { method: 'PATCH' }));
    replaceOrder(updated);
    return updated;
  }, []);

  return (
    <OrdersContext.Provider
      value={{ orders, loading, error, refetch, placeOrder, updateStatus, cancelOrder }}
    >
      {children}
    </OrdersContext.Provider>
  );
}

export function useOrders() {
  const context = useContext(OrdersContext);
  if (context === null) {
    throw new Error('useOrders() must be used inside <OrdersProvider>.');
  }
  return context;
}
