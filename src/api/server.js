// src/api/server.js
// Finds the laptop that runs the Express server – so the app works on ANY Wi-Fi
// without changing code or building the APK again.
//
// Why this is needed: the laptop gets a different IP on every Wi-Fi
// (home 192.168.100.9, university 10.0.13.61, hotspot 192.168.137.1 ...).
// An APK is built once, so a fixed address inside it breaks on a new network.
//
// How the address is found (first one that answers GET /api/health wins):
//   1. the address saved last time (AsyncStorage)
//   2. Expo Go only: the laptop that served the QR code (Constants.expoConfig.hostUri)
//   3. the default address below
//   4. auto-discovery: the phone reads its own IP (e.g. 10.0.13.40) and asks every
//      address 10.0.13.1 … 10.0.13.254 on port 5055 "are you /api/health?"
//   5. if nothing answers: the user types the IP the server prints (ServerStatus box)
//
// A3: when the server is online (Render), its address is set once in app.json ->
// expo.extra.apiUrl (e.g. "https://crustline-api.onrender.com"). Then the app always
// uses it, on any Wi-Fi or mobile data, and skips the laptop search completely.

import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Network from 'expo-network';

export const PORT = 5055;
// Online server address from app.json (empty = use the laptop on the same Wi-Fi)
export const CLOUD_URL = (Constants.expoConfig?.extra?.apiUrl || '').trim().replace(/\/+$/, '') || null;
export const DEFAULT_URL = 'http://192.168.100.9:5055'; // home Wi-Fi (only a starting guess)
const SERVER_KEY = '@crustline/serverUrl';
const CHECK_MS = 1500; // how long to wait for one address
const BATCH = 64; // how many addresses are asked at the same time while scanning

// ---------- current address + simple "subscribe" so the UI can show the status ----------
let baseUrl = CLOUD_URL ?? DEFAULT_URL;
let status = 'idle'; // 'idle' | 'searching' | 'connected' | 'notFound'
const listeners = new Set();

export const getBaseUrl = () => baseUrl;
export const getServerStatus = () => ({ baseUrl, status });
export function subscribeServer(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener); // cleanup for useEffect
}
function setStatus(next) {
  status = next;
  listeners.forEach((l) => l({ baseUrl, status }));
}

// "10.0.13.61" or "10.0.13.61:5055" or "http://10.0.13.61:5055/" -> "http://10.0.13.61:5055"
export function toServerUrl(text) {
  let t = String(text || '').trim().replace(/\/+$/, '');
  if (!t) return null;
  if (!/^https?:\/\//.test(t)) t = `http://${t}`;
  // an https address (online server) uses the normal port; only a laptop address needs :5055
  if (t.startsWith('http://') && !/:\d+$/.test(t.replace(/^https?:\/\//, ''))) t = `${t}:${PORT}`;
  return t;
}

// Asks one address for /api/health; true if our server answered
export async function isServerAt(url, ms = CHECK_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(`${url}/api/health`, { signal: controller.signal });
    const data = await res.json();
    return res.ok && data?.status === 'ok' && data?.app === 'crustline'; // A3: never connect to the A2 server
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function rememberUrl(url) {
  baseUrl = url;
  setStatus('connected');
  try {
    await AsyncStorage.setItem(SERVER_KEY, url); // remember for next time
  } catch {
    // not critical
  }
}

// Expo Go: the QR code came from the laptop, so its address is known
function expoGoUrl() {
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return host && /^\d+\.\d+\.\d+\.\d+$/.test(host) ? `http://${host}:${PORT}` : null;
}

// Auto-discovery on the phone's own network (the last part 1–254)
async function scanNetwork() {
  let ip;
  try {
    ip = await Network.getIpAddressAsync(); // e.g. "10.0.13.40"
  } catch {
    return null;
  }
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(ip || '') || ip === '0.0.0.0') return null;
  const prefix = ip.split('.').slice(0, 3).join('.');
  const candidates = [];
  for (let n = 1; n <= 254; n += 1) {
    if (`${prefix}.${n}` !== ip) candidates.push(`http://${prefix}.${n}:${PORT}`);
  }
  // ask 64 addresses at once (about 2 s per batch, 4 batches at most)
  for (let i = 0; i < candidates.length; i += BATCH) {
    const batch = candidates.slice(i, i + BATCH);
    // eslint-disable-next-line no-await-in-loop
    const results = await Promise.all(batch.map((url) => isServerAt(url).then((ok) => (ok ? url : null))));
    const found = results.find(Boolean);
    if (found) return found;
  }
  return null;
}

// Runs the steps 1–4 above. Only one search at a time (others wait for the same result).
let searching = null;
export function findServer() {
  if (CLOUD_URL) {
    // Online server: no search needed. A free server may be asleep; the first
    // request simply takes a little longer while it wakes up.
    baseUrl = CLOUD_URL;
    setStatus('connected');
    fetch(`${CLOUD_URL}/api/health`).catch(() => {}); // wake it up early
    return Promise.resolve(CLOUD_URL);
  }
  if (searching) return searching;
  searching = (async () => {
    setStatus('searching');
    let saved = null;
    try {
      saved = await AsyncStorage.getItem(SERVER_KEY);
    } catch {
      // ignore
    }
    const quick = [...new Set([saved, expoGoUrl(), baseUrl, DEFAULT_URL].filter(Boolean))];
    for (const url of quick) {
      // eslint-disable-next-line no-await-in-loop
      if (await isServerAt(url)) {
        await rememberUrl(url);
        return url;
      }
    }
    const found = await scanNetwork();
    if (found) {
      await rememberUrl(found);
      return found;
    }
    setStatus('notFound');
    return null;
  })().finally(() => {
    searching = null;
  });
  return searching;
}

// Requests wait for a search that is already running, so they use the address it finds
export function waitForServer() {
  return searching ?? Promise.resolve(baseUrl);
}

// Step 5: the user typed an address. Returns true if the server answered there.
export async function setServerManually(text) {
  const url = toServerUrl(text);
  if (!url) return false;
  setStatus('searching');
  if (await isServerAt(url, 3000)) {
    await rememberUrl(url);
    return true;
  }
  setStatus('notFound');
  return false;
}

// Start looking for the server as soon as the app loads (before any screen sends a
// request). request() in client.js waits for this search with waitForServer().
findServer();
