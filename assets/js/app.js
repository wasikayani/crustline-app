// Crustline website - shared code (API, login, cart, header, footer)
const API = 'https://crustline-api.onrender.com';
const PROMOS = { WELCOME10: 10, FEAST20: 20 };
const SHOP = { phone: '(330) 555-0148', address: '120 South Main Street, Akron, OH 44308' };

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// ---------- Country (same rules as the app and server) ----------
const REGIONS = {
  PK: { code: 'PK', name: 'Pakistan', flag: '🇵🇰', currency: 'PKR', symbol: 'Rs', decimals: 0, taxRate: 0, taxIncluded: true, taxLabel: 'Prices include tax', pointsUnit: 100, pointsText: '1 point for every Rs 100', phoneExample: '0300-1234567' },
  US: { code: 'US', name: 'United States', flag: '🇺🇸', currency: 'USD', symbol: '$', decimals: 2, taxRate: 0.0675, taxIncluded: false, taxLabel: 'Sales tax (6.75%)', pointsUnit: 1, pointsText: '1 point for every $1', phoneExample: '(330) 555-0148' },
  GB: { code: 'GB', name: 'United Kingdom', flag: '🇬🇧', currency: 'GBP', symbol: '£', decimals: 2, taxRate: 0.2, taxIncluded: true, taxLabel: 'Includes VAT (20%)', pointsUnit: 1, pointsText: '1 point for every £1', phoneExample: '07700 900123' },
};
const Region = {
  code: () => (REGIONS[localStorage.getItem('cl_region')] ? localStorage.getItem('cl_region') : 'US'),
  get: () => REGIONS[Region.code()],
  set(code) {
    if (!REGIONS[code] || code === Region.code()) return;
    localStorage.setItem('cl_region', code);
    localStorage.removeItem('cl_cart'); // prices differ between countries
    location.reload();
  },
};
const withCommas = (t) => t.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
function money(n, code) {
  const r = REGIONS[code] || Region.get();
  const v = Number(n || 0);
  if (r.decimals === 0) return `${r.symbol} ${withCommas(String(Math.round(v)))}`;
  const [w, c] = v.toFixed(2).split('.');
  return `${r.symbol}${withCommas(w)}.${c}`;
}
const roundMoney = (n) => { const f = 10 ** Region.get().decimals; return Math.round(n * f) / f; };
const round2 = roundMoney;

// Ask the image service for the size we actually show
function sized(url, w, h) {
  if (!url || !/images\.unsplash\.com/.test(url)) return url;
  const base = url.split('?')[0];
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  return `${base}?w=${Math.round(w * dpr)}&h=${Math.round((h || w) * dpr)}&q=70&auto=format&fit=crop`;
}

// ---------- API ----------
async function api(path, { method = 'GET', body, auth = false } = {}) {
  const headers = { 'Content-Type': 'application/json', 'X-Region': Region.code() };
  if (auth) {
    const t = Auth.token();
    if (t) headers.Authorization = 'Bearer ' + t;
  }
  // The free server sleeps when idle: tell people why the first load is slow
  const slow = setTimeout(() => toast('Waking up the kitchen… first load can take up to a minute.', 8000), 3500);
  try {
    const res = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && auth) { Auth.clear(); }
    if (!res.ok) throw new Error(data.message || 'Something went wrong. Please try again.');
    return data;
  } catch (err) {
    if (err instanceof TypeError) throw new Error('Cannot reach Crustline right now. Check your internet and try again.');
    throw err;
  } finally {
    clearTimeout(slow);
  }
}

// ---------- Login ----------
const Auth = {
  token: () => localStorage.getItem('cl_token'),
  user: () => { try { return JSON.parse(localStorage.getItem('cl_user')); } catch { return null; } },
  save(res) {
    localStorage.setItem('cl_token', res.token);
    localStorage.setItem('cl_user', JSON.stringify({ _id: res._id, name: res.name, email: res.email, role: res.role }));
  },
  clear() { localStorage.removeItem('cl_token'); localStorage.removeItem('cl_user'); },
  async login(email, password) { const r = await api('/api/auth/login', { method: 'POST', body: { email, password } }); Auth.save(r); return r; },
  async register(name, email, password) { const r = await api('/api/auth/register', { method: 'POST', body: { name, email, password } }); Auth.save(r); return r; },
};

// ---------- Cart (kept in this browser) ----------
const Cart = {
  all() { try { return JSON.parse(localStorage.getItem('cl_cart')) || []; } catch { return []; } },
  save(items) { localStorage.setItem('cl_cart', JSON.stringify(items)); updateCartBadge(); document.dispatchEvent(new Event('cart')); },
  add(item) {
    const items = Cart.all();
    const found = items.find((i) => i.id === item._id);
    if (found) found.qty += 1;
    else items.push({ id: item._id, name: item.name, price: item.price, image: item.image, qty: 1 });
    Cart.save(items);
    toast(`${item.name} added`);
  },
  change(id, delta) {
    const items = Cart.all().map((i) => (i.id === id ? { ...i, qty: i.qty + delta } : i)).filter((i) => i.qty > 0);
    Cart.save(items);
  },
  qty: (id) => (Cart.all().find((i) => i.id === id) || {}).qty || 0,
  count: () => Cart.all().reduce((n, i) => n + i.qty, 0),
  subtotal: () => round2(Cart.all().reduce((s, i) => s + i.price * i.qty, 0)),
  clear() { Cart.save([]); },
};

// Same bill steps as the server: subtotal -> discount -> tax for the chosen country
// (USA adds sales tax; UK VAT is inside the price; Pakistan prices include tax)
function bill(subtotal, promo) {
  const r = Region.get();
  const pct = PROMOS[String(promo || '').trim().toUpperCase()] || 0;
  const discount = round2((subtotal * pct) / 100);
  const after = round2(subtotal - discount);
  const tax = r.taxIncluded ? round2(after - after / (1 + r.taxRate)) : round2(after * r.taxRate);
  const total = r.taxIncluded ? after : round2(after + tax);
  return { subtotal, discount, tax, total, points: Math.floor(total / r.pointsUnit) };
}

// ---------- Toast ----------
let toastTimer;
function toast(msg, ms = 2600) {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

// ---------- Header and footer ----------
function updateCartBadge() {
  const b = $('#cart-count');
  if (b) b.textContent = Cart.count();
}

function renderChrome(active) {
  const user = Auth.user();
  const link = (href, label, key) => `<a href="${href}"${active === key ? ' aria-current="page"' : ''}>${label}</a>`;
  const header = document.createElement('header');
  header.className = 'site-header';
  header.innerHTML = `
    <div class="wrap">
      <a class="brand" href="index.html"><img src="assets/img/logo.svg" alt="" width="40" height="40"><b class="wordmark">Crust<span>line</span></b></a>
      <nav class="nav" aria-label="Main">
        ${link('menu.html', 'Menu', 'menu')}
        ${link('account.html', 'Crust Club', 'account')}
        ${link('index.html#app', 'Get the app', 'app')}
        ${link('index.html#visit', 'Visit us', 'visit')}
      </nav>
      <div class="header-actions">
        <label class="sr-only" for="region">Country</label>
        <select id="region" class="region-select" aria-label="Country and currency">
          ${Object.values(REGIONS).map((r) => `<option value="${r.code}"${r.code === Region.code() ? ' selected' : ''}>${r.flag} ${r.currency}</option>`).join('')}
        </select>
        <a class="btn btn-ghost" href="account.html">${user ? esc(user.name.split(' ')[0]) : 'Sign in'}</a>
        <a class="btn btn-primary" href="checkout.html" aria-label="Cart">Cart <span class="cart-count" id="cart-count">0</span></a>
      </div>
    </div>`;
  document.body.prepend(header);
  $('#region').addEventListener('change', (e) => {
    if (Cart.count() && !confirm('Switch country? Prices change and your cart will be emptied.')) { e.target.value = Region.code(); return; }
    Region.set(e.target.value);
  });
  document.querySelectorAll('[data-points-text]').forEach((el) => { el.textContent = 'Earn ' + Region.get().pointsText; });

  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  footer.innerHTML = `
    <div class="wrap">
      <a class="brand" href="index.html"><b class="wordmark">Crust<span>line</span></b></a>
      <span>${SHOP.address} · <a href="tel:+13305550148">${SHOP.phone}</a></span>
      <span>© ${new Date().getFullYear()} Crustline. Order direct, eat local.</span>
    </div>`;
  document.body.appendChild(footer);
  updateCartBadge();
}

// Status steps used by tracking and account pages
const STEPS = ['Pending', 'Preparing', 'Ready', 'Served'];
const timeOf = (iso) => (iso ? new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '');

// Gentle reveal for static sections as they scroll into view
(function reveal() {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.documentElement.classList.add('js');
  const ready = () => {
    const groups = document.querySelectorAll('.hero-copy, .hero-media, .grid > .card, .section-head, .club, #app > div, .shots figure, .reviews figure, .visit > div, .app-perks li');
    const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    groups.forEach((el) => {
      const sibs = el.parentElement ? [...el.parentElement.children] : [];
      el.style.setProperty('--d', Math.min(sibs.indexOf(el), 4) * 0.08 + 's');
      el.classList.add('reveal'); io.observe(el);
    });
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', ready) : ready();
})();

// Smooth scroll for in-page links, including links that arrive from another page
(function smoothLinks() {
  const go = (hash) => { const t = hash && document.querySelector(hash); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); return !!t; };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href*="#"]');
    if (!a) return;
    const url = new URL(a.href, location.href);
    if (url.pathname === location.pathname && url.hash && go(url.hash)) { e.preventDefault(); history.pushState(null, '', url.hash); }
  });
  if (location.hash) { history.scrollRestoration = 'manual'; window.addEventListener('load', () => { scrollTo(0, 0); setTimeout(() => go(location.hash), 150); }); }
})();
