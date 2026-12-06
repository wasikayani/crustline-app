// __tests__/orderTotals.test.js
// A3 (Hearth & Slice): checks the Order Summary maths in US dollars
// (no service charge, 6.75% sales tax, promo applied before tax).

import {
  calculateTotals,
  calculateBill,
  SERVICE_CHARGE_RATE,
  SALES_TAX_RATE,
} from '../src/utils/orderTotals';

const items = [
  { id: 'p1', price: 16.99, quantity: 2 }, // 2 x Classic Pepperoni
  { id: 's1', price: 5.99, quantity: 1 }, // 1 x Garlic Knots
];

describe('calculateTotals', () => {
  test('rates are 0% service charge and 6.75% sales tax', () => {
    expect(SERVICE_CHARGE_RATE).toBe(0);
    expect(SALES_TAX_RATE).toBe(0.0675);
  });

  test('without a promo code', () => {
    const t = calculateTotals(items, 0);
    expect(t.subtotal).toBeCloseTo(39.97);
    expect(t.discount).toBe(0);
    expect(t.serviceCharge).toBe(0);
    expect(t.salesTax).toBeCloseTo(2.698, 3);
    expect(t.grandTotal).toBeCloseTo(42.668, 3);
    expect(t.itemCount).toBe(3);
  });

  test('with a 10% promo - tax applies after the discount', () => {
    const t = calculateTotals(items, 10);
    expect(t.discount).toBeCloseTo(3.997, 3);
    expect(t.salesTax).toBeCloseTo(2.428, 3);
    expect(t.grandTotal).toBeCloseTo(38.401, 3);
  });

  test('empty cart totals are all zero', () => {
    expect(calculateTotals([], 20).grandTotal).toBe(0);
  });
});

// Rounded to cents, the same as the server's bill
describe('calculateBill (same rounding as the server)', () => {
  test('matches the server flow test: $39.97 + $2.70 tax = $42.67', () => {
    const b = calculateBill(items, 0);
    expect([b.subtotal, b.discount, b.serviceCharge, b.salesTax, b.grandTotal]).toEqual([
      39.97, 0, 0, 2.7, 42.67,
    ]);
  });

  test('with a 10% promo', () => {
    const b = calculateBill(items, 10);
    expect([b.subtotal, b.discount, b.serviceCharge, b.salesTax, b.grandTotal]).toEqual([
      39.97, 4, 0, 2.43, 38.4,
    ]);
  });
});
