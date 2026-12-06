// src/context/ReservationContext.js
// Shared list of reservations + the restaurant tables (A1 Q9/Q10).
//
// Assignment 2 – Q7: bookings now live in MongoDB. This context keeps a copy loaded
// from the server:
//   customer -> GET /api/reservations/my   (their own bookings)
//   manager  -> GET /api/reservations      (all bookings, managers only)
//   tables   -> GET /api/tables
// Changes go to the server first:
//   addReservation          -> POST  /api/reservations          (server checks seats + clashes: 409)
//   updateReservationStatus -> PATCH /api/reservations/:id      (manager: Confirmed / Declined)
//   cancelReservation       -> PATCH /api/reservations/:id/cancel (customer)
// The mock reservations and the AsyncStorage saving from A1 were removed.

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { request } from '../api/client';
import { useAuth } from './AuthContext';

const ReservationContext = createContext(null);

// Server booking -> the shape the A1 screens use
export function toAppReservation(r) {
  return {
    id: r._id,
    userId: r.user?._id ?? r.user,
    name: r.name,
    phone: r.phone,
    date: r.date,
    time: r.time,
    partySize: r.partySize,
    tableId: r.table?._id ?? r.table,
    tableNumber: r.table?.number,
    note: r.note,
    status: r.status,
    createdAt: r.createdAt,
  };
}

export function ReservationProvider({ children }) {
  const { user } = useAuth();
  const [reservations, setReservations] = useState([]);
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const path = user ? (user.role === 'manager' ? '/api/reservations' : '/api/reservations/my') : null;
  const pathRef = useRef(path);
  pathRef.current = path;

  const refetch = useCallback(
    async ({ silent = false } = {}) => {
      if (!path) return false;
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const [list, tableList] = await Promise.all([request(path), request('/api/tables')]);
        if (pathRef.current === path) {
          setReservations(list.map(toAppReservation));
          setTables(tableList); // client.js already added "id" to each table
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

  useEffect(() => {
    if (!path) {
      setReservations([]);
      return;
    }
    refetch();
  }, [path, refetch]);

  const replaceReservation = (updated) =>
    setReservations((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));

  // These throw an Error with the server's message (e.g. 409 "table already booked")
  const addReservation = useCallback(async (body) => {
    const created = toAppReservation(await request('/api/reservations', { method: 'POST', body }));
    setReservations((prev) => [created, ...prev]);
    return created;
  }, []);

  // Manager: accept ("Confirmed") or decline ("Declined")
  const updateReservationStatus = useCallback(async (id, status) => {
    const updated = toAppReservation(
      await request(`/api/reservations/${id}`, { method: 'PATCH', body: { status } }),
    );
    replaceReservation(updated);
    return updated;
  }, []);

  // Customer: cancel their own booking
  const cancelReservation = useCallback(async (id) => {
    const updated = toAppReservation(
      await request(`/api/reservations/${id}/cancel`, { method: 'PATCH' }),
    );
    replaceReservation(updated);
    return updated;
  }, []);

  return (
    <ReservationContext.Provider
      value={{
        reservations,
        tables,
        loading,
        error,
        refetch,
        addReservation,
        updateReservationStatus,
        cancelReservation,
      }}
    >
      {children}
    </ReservationContext.Provider>
  );
}

export function useReservationContext() {
  const context = useContext(ReservationContext);
  if (context === null) {
    throw new Error('useReservationContext() must be used inside <ReservationProvider>.');
  }
  return context;
}
