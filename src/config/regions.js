// src/config/regions.js
// A3: countries the demo supports. Same rules as server/config/regions.js.
// The server decides the real prices and bill; this file is only for showing them.

export const REGIONS = {
  PK: {
    code: 'PK', name: 'Pakistan', flag: '🇵🇰', currency: 'PKR', symbol: 'Rs', decimals: 0,
    taxRate: 0, taxIncluded: true, taxLabel: 'Prices include tax',
    pointsUnit: 100, pointsText: '1 point for every Rs 100',
    phoneExample: '0300-1234567', phoneRegex: /^03\d{2}-\d{7}$/,
  },
  US: {
    code: 'US', name: 'United States', flag: '🇺🇸', currency: 'USD', symbol: '$', decimals: 2,
    taxRate: 0.0675, taxIncluded: false, taxLabel: 'Sales tax (6.75%)',
    pointsUnit: 1, pointsText: '1 point for every $1',
    phoneExample: '(330) 555-0148', phoneRegex: /^\(\d{3}\) \d{3}-\d{4}$/,
  },
  GB: {
    code: 'GB', name: 'United Kingdom', flag: '🇬🇧', currency: 'GBP', symbol: '£', decimals: 2,
    taxRate: 0.2, taxIncluded: true, taxLabel: 'Includes VAT (20%)',
    pointsUnit: 1, pointsText: '1 point for every £1',
    phoneExample: '07700 900123', phoneRegex: /^07\d{3} \d{6}$/,
  },
};

export const REGION_ORDER = ['PK', 'US', 'GB'];
export const DEFAULT_REGION = 'US';
export const getRegion = (code) => REGIONS[code] || REGIONS[DEFAULT_REGION];

const withCommas = (text) => text.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

// 1899 -> "Rs 1,899"   16.5 -> "$16.50"   13.99 -> "£13.99"
export function formatMoney(value, region) {
  const r = typeof region === 'string' ? getRegion(region) : region || REGIONS[DEFAULT_REGION];
  const n = Number(value) || 0;
  if (r.decimals === 0) return `${r.symbol} ${withCommas(String(Math.round(n)))}`;
  const [whole, cents] = n.toFixed(2).split('.');
  return `${r.symbol}${withCommas(whole)}.${cents}`;
}

// Short form for dashboard cards: "Rs 12.5k", "$840"
export function formatShortMoney(value, region) {
  const r = typeof region === 'string' ? getRegion(region) : region || REGIONS[DEFAULT_REGION];
  const n = Number(value) || 0;
  const space = r.decimals === 0 ? ' ' : '';
  if (n >= 1000) return `${r.symbol}${space}${(n / 1000).toFixed(1)}k`;
  return `${r.symbol}${space}${Math.round(n)}`;
}

// The country chosen in the app (RegionContext keeps this in step), so plain helpers
// like formatPrice() can be used in any file without a hook.
let currentCode = DEFAULT_REGION;
export const setCurrentRegion = (code) => {
  currentCode = REGIONS[code] ? code : DEFAULT_REGION;
};
export const currentRegion = () => getRegion(currentCode);
export const formatPrice = (value) => formatMoney(value, currentCode);

// Keeps digits and adds the country's spacing while typing
export function formatPhone(text, code = 'PK') {
  const digits = String(text).replace(/\D/g, '');
  if (code === 'US') {
    const d = digits.slice(0, 10);
    if (d.length <= 3) return d;
    if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
    return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  }
  if (code === 'GB') {
    const d = digits.slice(0, 11);
    return d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d;
  }
  const d = digits.slice(0, 11);
  return d.length > 4 ? `${d.slice(0, 4)}-${d.slice(4)}` : d;
}
