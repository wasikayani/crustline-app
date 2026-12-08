// A3: country rules – currency format, bill per country, phone formats
import { REGIONS, formatMoney, formatShortMoney, formatPhone } from '../src/config/regions';
import { calculateBill } from '../src/utils/orderTotals';
import { validateReservation } from '../src/utils/reservationRules';

const items = [{ price: 2199, quantity: 2 }, { price: 349, quantity: 1 }];

describe('formatMoney', () => {
  test('shows each currency the local way', () => {
    expect(formatMoney(4747, 'PK')).toBe('Rs 4,747');
    expect(formatMoney(16.5, 'US')).toBe('$16.50');
    expect(formatMoney(1234.5, 'GB')).toBe('£1,234.50');
    expect(formatShortMoney(12500, 'PK')).toBe('Rs 12.5k');
  });
});

describe('calculateBill per country', () => {
  test('Pakistan: tax included, whole rupees, no tax line', () => {
    const bill = calculateBill(items, 10, REGIONS.PK);
    expect(bill.subtotal).toBe(4747);
    expect(bill.discount).toBe(475);
    expect(bill.salesTax).toBe(0);
    expect(bill.grandTotal).toBe(4272);
  });

  test('USA: 6.75% sales tax is added', () => {
    const bill = calculateBill([{ price: 16.99, quantity: 1 }], 0, REGIONS.US);
    expect(bill.salesTax).toBe(1.15);
    expect(bill.grandTotal).toBe(18.14);
  });

  test('UK: 20% VAT is inside the price, not added', () => {
    const bill = calculateBill([{ price: 12, quantity: 1 }], 0, REGIONS.GB);
    expect(bill.salesTax).toBe(2);
    expect(bill.grandTotal).toBe(12);
  });
});

describe('phone numbers', () => {
  test('format while typing', () => {
    expect(formatPhone('03001234567', 'PK')).toBe('0300-1234567');
    expect(formatPhone('3305550148', 'US')).toBe('(330) 555-0148');
    expect(formatPhone('07700900123', 'GB')).toBe('07700 900123');
  });

  test('booking accepts the chosen country only', () => {
    const base = { date: '2099-01-01', time: '19:00', partySize: 2, tableId: 't1', name: 'Sam Lee' };
    const now = new Date(2026, 0, 1);
    expect(validateReservation({ ...base, phone: '(330) 555-0148' }, now, 'US').phone).toBeUndefined();
    expect(validateReservation({ ...base, phone: '0300-1234567' }, now, 'US').phone).toBeDefined();
    expect(validateReservation({ ...base, phone: '07700 900123' }, now, 'GB').phone).toBeUndefined();
  });
});
