// Crustline website - shared code (API, login, cart, header, footer)
const API = 'https://crustline-api.onrender.com';
const TAX_RATE = 0.0675;
const PROMOS = { WELCOME10: 10, FEAST20: 20 };
const SHOP = { phone: '(330) 555-0148', address: '120 South Main Street, Akron, OH 44308' };

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => '$' + Number(n || 0).toFixed(2);
const round2 = (n) => Math.round(n * 100) / 100;

// Ask the image service for the size we actually show
function sized(url, w, h) {
  if (!url || !/images\.unsplash\.com/.test(url)) return url;
  const base = url.split('?')[0];
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  return `${base}?w=${Math.round(w * dpr)}&h=${Math.round((h || w) * dpr)}&q=70&auto=format&fit=crop`;
}

// ---------- API ----------
async function api(path, { method = 'GET', body, auth = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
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

// Same bill steps as the server: subtotal -> discount -> 6.75% tax
function bill(subtotal, promo) {
  const pct = PROMOS[String(promo || '').trim().toUpperCase()] || 0;
  const discount = round2((subtotal * pct) / 100);
  const after = round2(subtotal - discount);
  const tax = round2(after * TAX_RATE);
  return { subtotal, discount, tax, total: round2(after + tax), points: Math.floor(after + tax) };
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
        <a class="btn btn-ghost" href="account.html">${user ? esc(user.name.split(' ')[0]) : 'Sign in'}</a>
        <a class="btn btn-primary" href="checkout.html" aria-label="Cart">Cart <span class="cart-count" id="cart-count">0</span></a>
      </div>
    </div>`;
  document.body.prepend(header);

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
