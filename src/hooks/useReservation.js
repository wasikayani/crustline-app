// src/hooks/useReservation.js
// Question 9 – ALL table-booking logic lives in this custom hook, so
// ReservationScreen and MyReservationsScreen contain only UI code.
//
// It manages: selected date, time slot, party size, table and contact details,
// checks availability against the tables + existing bookings, and exposes
// createReservation() and cancelReservation().
//
// A2 Q7: the data comes from the server:
//   tables          -> ReservationContext (GET /api/tables)
//   taken slots     -> useApi('/api/reservations/booked?date=…')  (table + time only)
//   create / cancel -> POST /api/reservations, PATCH /api/reservations/:id/cancel
// The A1 checks (party size, phone, 1 hour ahead, free table) still run in the app first,
// and the server checks seats and clashes again (409 if someone was faster).
//
// It is built from other hooks (hook composition):
//   useForm               -> values, errors, validation (Q9)
//   useReservationContext -> tables + the customer's bookings (from the server)
//   useApi                -> which tables are already booked on the chosen date
//   useAuth               -> who is booking
//   useMemo               -> slot statuses / free tables recalculated only when inputs change
//
// Hook rules: name starts with "use", hooks called only at the top level, no JSX returned.

import { useMemo } from 'react';
import useApi from './useApi';
import useForm from './useForm';
import { useAuth } from '../context/AuthContext';
import { useReservationContext } from '../context/ReservationContext';
import { TIME_SLOTS } from '../data/tables';
import {
  MIN_PARTY,
  MAX_PARTY,
  addDays,
  toDateKey,
  formatPhone,
  getFreeTables,
  getSlotStatuses,
  validateReservation,
} from '../utils/reservationRules';
import { currentRegion } from '../config/regions';

// A3: the phone number is checked in the chosen country's format
const validateBooking = (values) => validateReservation(values, new Date(), currentRegion().code);

const DAYS_AHEAD = 14; // how many dates to offer
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Readable label for a date key: "Tue, 30 Sep"
export const formatDateLabel = (dateKey) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return `${WEEKDAYS[date.getDay()]}, ${d} ${MONTHS[m - 1]}`;
};

export default function useReservation() {
  const { user } = useAuth();
  const {
    reservations,
    tables,
    addReservation,
    cancelReservation: cancelOnServer,
  } = useReservationContext();

  // Next 14 days for the date chips
  const dateOptions = useMemo(
    () =>
      Array.from({ length: DAYS_AHEAD }, (_, i) => {
        const d = addDays(new Date(), i);
        return {
          key: toDateKey(d),
          label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : WEEKDAYS[d.getDay()],
          day: d.getDate(),
          month: MONTHS[d.getMonth()],
        };
      }),
    [],
  );

  const { values, errors, handleChange, handleSubmit, reset, isValid } = useForm(
    {
      date: dateOptions[0].key,
      time: null,
      partySize: 2,
      tableId: null,
      name: user?.fullName ?? '',
      phone: '',
      note: '',
    },
    validateBooking,
  );

  // ---------- Taken slots for the chosen date (from the server) ----------
  // Re-loads automatically when the date changes (the path changes -> useApi refetches)
  const { data: bookedData, refetch: refetchBooked } = useApi(
    `/api/reservations/booked?date=${values.date}`,
  );
  // Same shape the A1 rules expect: { date, time, tableId, status }
  const booked = useMemo(
    () =>
      (bookedData ?? []).map((b) => ({
        date: values.date,
        time: b.time,
        tableId: b.table,
        status: 'Confirmed',
      })),
    [bookedData, values.date],
  );

  // ---------- Availability (derived data -> useMemo) ----------
  const slots = useMemo(
    () => getSlotStatuses(tables, booked, values.date, values.partySize, TIME_SLOTS),
    [tables, booked, values.date, values.partySize],
  );

  const freeTables = useMemo(
    () =>
      values.time ? getFreeTables(tables, booked, values.date, values.time, values.partySize) : [],
    [tables, booked, values.date, values.time, values.partySize],
  );

  const selectedTable = tables.find((t) => t.id === values.tableId) ?? null;

  // ---------- Keep time + table valid whenever date / party / time changes ----------
  // If the chosen slot is no longer free, clear it; otherwise keep the chosen table
  // if it still fits, or pick the smallest free table automatically.
  const syncSelection = (date, partySize, time, preferredTableId) => {
    if (!time) {
      handleChange('tableId', null);
      return;
    }
    // (when the date changes, the new day's bookings arrive a moment later and
    //  the slots update; the server double-checks on save anyway)
    const free = getFreeTables(tables, booked, date, time, partySize);
    if (free.length === 0) {
      handleChange('time', null);
      handleChange('tableId', null);
      return;
    }
    const keep = free.find((t) => t.id === preferredTableId);
    handleChange('tableId', keep ? keep.id : free[0].id);
  };

  const selectDate = (dateKey) => {
    handleChange('date', dateKey);
    syncSelection(dateKey, values.partySize, values.time, values.tableId);
  };

  const setPartySize = (size) => {
    const clamped = Math.min(MAX_PARTY, Math.max(MIN_PARTY, size));
    handleChange('partySize', clamped);
    syncSelection(values.date, clamped, values.time, values.tableId);
  };

  const selectTime = (time) => {
    const slot = slots.find((s) => s.time === time);
    if (!slot || slot.status !== 'available') return; // disabled slots cannot be chosen
    handleChange('time', time);
    syncSelection(values.date, values.partySize, time, values.tableId);
  };

  const selectTable = (tableId) => handleChange('tableId', tableId);
  const setName = (text) => handleChange('name', text);
  const setPhone = (text) => handleChange('phone', formatPhone(text, currentRegion().code)); // country format
  const setNote = (text) => handleChange('note', text);

  // ---------- Actions ----------
  // Validate first; the screen shows the confirmation modal in onValid
  const reviewBooking = (onValid, onInvalid) => handleSubmit(onValid, onInvalid);

  // Save the booking on the server (called after the user confirms in the modal).
  // Returns { ok: true, reservation } or { ok: false, message } – the screen shows it.
  const createReservation = async () => {
    try {
      const reservation = await addReservation({
        table: values.tableId,
        date: values.date,
        time: values.time,
        partySize: values.partySize,
        name: values.name.trim(),
        phone: values.phone,
        note: values.note.trim(),
      }); // status "Pending" – the manager accepts or declines in the dashboard
      refetchBooked({ silent: true }); // this slot is now taken
      // Start a fresh form but keep the contact details for next time
      reset({ ...values, time: null, tableId: null, note: '' });
      return { ok: true, reservation };
    } catch (err) {
      refetchBooked({ silent: true }); // e.g. 409: someone else just booked it
      return { ok: false, message: err.message };
    }
  };

  // Returns { ok } so the screen can show an error message
  const cancelReservation = async (id) => {
    try {
      await cancelOnServer(id);
      refetchBooked({ silent: true });
      return { ok: true };
    } catch (err) {
      return { ok: false, message: err.message };
    }
  };

  // The logged-in customer's bookings, soonest first
  const myReservations = useMemo(
    () =>
      reservations
        .filter((r) => r.userId === user?.id)
        .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)),
    [reservations, user?.id],
  );

  return {
    // form state
    values,
    errors,
    isValid,
    // options + derived data
    dateOptions,
    slots,
    freeTables,
    selectedTable,
    myReservations,
    minParty: MIN_PARTY,
    maxParty: MAX_PARTY,
    // setters
    selectDate,
    setPartySize,
    selectTime,
    selectTable,
    setName,
    setPhone,
    setNote,
    // actions
    reviewBooking,
    createReservation,
    cancelReservation,
  };
}
