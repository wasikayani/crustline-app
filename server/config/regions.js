// server/config/regions.js
// Countries the demo can run in. The app and website send the chosen country in the
// "X-Region" header; the server uses it for prices, tax and loyalty points.
// USA is the default, so older app builds keep working unchanged.

const REGIONS = {
  US: {
    code: 'US', name: 'United States', currency: 'USD', symbol: '$', decimals: 2,
    taxRate: 0.0675, taxIncluded: false, taxLabel: 'Sales tax (6.75%)',
    pointsUnit: 1, // 1 point for every $1
  },
  GB: {
    code: 'GB', name: 'United Kingdom', currency: 'GBP', symbol: '£', decimals: 2,
    taxRate: 0.2, taxIncluded: true, taxLabel: 'Includes VAT (20%)',
    pointsUnit: 1, // 1 point for every £1
  },
  PK: {
    code: 'PK', name: 'Pakistan', currency: 'PKR', symbol: 'Rs', decimals: 0,
    taxRate: 0, taxIncluded: true, taxLabel: 'Prices include tax',
    pointsUnit: 100, // 1 point for every Rs 100
  },
};

// Rough rate from USD, only for dishes that have no price set for a country yet
const FALLBACK_RATE = { PKR: 140, GBP: 0.8 };

function regionFrom(req) {
  const code = String(req.get('X-Region') || req.query.region || 'US').toUpperCase();
  return REGIONS[code] || REGIONS.US;
}

// Round money the way each currency is shown (whole rupees, pence for $ and £)
function roundMoney(value, region) {
  const f = 10 ** region.decimals;
  return Math.round(value * f) / f;
}

function fallbackPrice(usd, currency) {
  const raw = usd * FALLBACK_RATE[currency];
  if (currency === 'PKR') return raw < 500 ? Math.round(raw / 10) * 10 : Math.round(raw / 50) * 50;
  return Math.max(0.99, Math.round(raw) - 0.01); // e.g. 13.99
}

// Price of a dish in the chosen country
function priceFor(item, region) {
  if (region.currency === 'USD') return item.price;
  const set = item.prices && item.prices[region.currency];
  return typeof set === 'number' ? set : fallbackPrice(item.price, region.currency);
}

module.exports = { REGIONS, regionFrom, roundMoney, priceFor };
