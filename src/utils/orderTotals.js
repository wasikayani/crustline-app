// src/utils/orderTotals.js
// Question 8 – pure price calculations shared by Order Summary (Q8) and Orders (Q10).
// No React code here, so it is easy to unit-test with Jest.

// ---------- Named rates ----------
export const SERVICE_CHARGE_RATE = 0; // A3: no service charge in US pizzerias
export const SALES_TAX_RATE = 0.0675; // A3: example US sales tax (6.75%)
const round2 = (n) => Math.round(n * 100) / 100; // dollars and cents

// Pure function – easy to test and reuse (Q10 uses the same totals).
// Order of calculation:
//   1. subtotal        = sum of price × quantity
//   2. discount        = subtotal × promo %
//   3. service charge  = (subtotal − discount) × 5%
//   4. sales tax       = (subtotal − discount) × 15%
//   5. grand total     = subtotal − discount + service charge + sales tax
export function calculateTotals(items, discountPercent) {
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const discount = (subtotal * discountPercent) / 100;
  const afterDiscount = subtotal - discount;
  const serviceCharge = afterDiscount * SERVICE_CHARGE_RATE;
  const salesTax = afterDiscount * SALES_TAX_RATE;
  const grandTotal = afterDiscount + serviceCharge + salesTax;
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  return { subtotal, discount, serviceCharge, salesTax, grandTotal, itemCount };
}

// A2 Q7: the SERVER calculates the real bill and rounds every line to whole rupees
// (server/controllers/orderController.js). This version uses the exact same steps,
// so the preview on the Order Summary screen matches the bill the server saves.
// A3: region = the chosen country (src/config/regions.js). Without one it works as
// before (USA: 6.75% sales tax added). Pakistan: tax included, whole rupees.
// UK: 20% VAT already inside the prices, so it is shown but not added.
export function calculateBill(items, discountPercent, region = null) {
  const decimals = region ? region.decimals : 2;
  const round = (n) => Math.round(n * 10 ** decimals) / 10 ** decimals;
  const taxRate = region ? region.taxRate : SALES_TAX_RATE;
  const taxIncluded = region ? region.taxIncluded : false;
  const subtotal = round(items.reduce((sum, i) => sum + i.price * i.quantity, 0));
  const discount = round((subtotal * discountPercent) / 100);
  const afterDiscount = round(subtotal - discount);
  const serviceCharge = round(afterDiscount * SERVICE_CHARGE_RATE);
  const salesTax = taxIncluded
    ? round(afterDiscount - afterDiscount / (1 + taxRate))
    : round(afterDiscount * taxRate);
  const grandTotal = taxIncluded ? afterDiscount : round(afterDiscount + serviceCharge + salesTax);
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  return { subtotal, discount, serviceCharge, salesTax, grandTotal, itemCount };
}
