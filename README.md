# Crustline — Direct Ordering App for Local Pizzerias

| | |
|---|---|
| **Students** | Muhammad Wasim ([@wasikayani](https://github.com/wasikayani)) · Uphaz William ([@uphaz-06](https://github.com/uphaz-06)) |
| **University** | Abasyn University Islamabad Campus (AUIC) |
| **Course** | Mobile Application Development — Fall 2026 |
| **Assignment** | A3 — Real business, real problem, working demo app |
| **Stack** | React Native (Expo) · Node.js + Express · MongoDB (Mongoose) · JWT |

> **Demo only.** "Crustline" is a made-up brand. This app does not use any real business's name or logo, and all food photos are placeholders. It is not published on the Play Store or App Store.

## Try it

| | |
|---|---|
| **Android app (APK)** | [Download from Expo](https://expo.dev/accounts/wasikayani/projects/crustline-app/builds/3801901c-ae3b-4910-85f5-1bb90a1afa0e) |
| **Website** | [teeztech.com/crustline](https://teeztech.com/crustline/) (same server, same accounts and orders as the app) |
| **Demo video** | [youtu.be/1betPzb4QO4](https://youtu.be/1betPzb4QO4) |
| **Customer login** | customer@crustline.demo / customer123 |
| **Manager login** | manager@crustline.demo / manager123 |

The server runs on a free plan and sleeps when idle, so the first request can take up to about 50 seconds.

The website source is in [`website/`](website): plain HTML, CSS and JavaScript, no build step. Upload the folder to any static host.

---

## The problem we are solving

Busy, well-reviewed local pizzerias in the US often have no app of their own. Their online orders go through delivery apps that:

1. **Take 15–30% of every delivery order** in commission.
2. **Keep the customer.** The shop never gets the customer's contact details, so it can't bring regulars back.
3. **Give the shop no control** over mistakes, late orders or deals.

People buy pizza again and again, so a shop's **own** app pays off quickly: every direct order saves the commission, and every reward point brings the customer back.

## What the app does

| Business problem | Feature in this app |
|---|---|
| Commission on every order | **Direct ordering** for **Pickup** or the shop's own **Delivery** (address + time), with no per-order fee |
| Customers don't come back | **Crust Club**: 1 point per $1, and 100 points = a free large pizza |
| Reordering takes effort | **One-tap Reorder** on past orders |
| Customer can't see the order | **Live order tracking** (Pending → Preparing → Ready → Served) |
| Owner can't control the menu | **Manager dashboard**: add or edit items, mark sold out, update order status |
| Wrong totals or prices | The **server** calculates every bill (6.75% sales tax); the app only sends item ids |

### Screens (customer)
Login · Menu (search, categories, "Order direct & earn points" banner) · Cart (promo codes) · Order Summary (Pickup / Delivery / Dine-in) · Order Tracking · My Orders (Reorder) · Profile (Crust Club, dark mode)

### Screens (manager)
Dashboard: live orders, status updates, menu management

## How it works

```
Expo app (React Native)  ──JSON──>  Express API  ──Mongoose──>  MongoDB
  contexts + useReducer             JWT auth, bcrypt              users, menuItems,
  useApi hook                       server-side bill + points     orders, tables
```

- An order is placed as `POST /api/orders` with item ids, quantities, type, time and address. The server reads the real prices and saves the bill.
- When the manager marks an order **Served**, the server adds `floor(total)` points to the customer (`$inc`).
- `GET /api/auth/me` returns the customer's points for the rewards card.

## Setup on a new computer (step by step)

Follow this once on any Windows laptop (for example a teammate's).

### 1. Install these first
| Tool | Where | Check it works |
|---|---|---|
| Node.js LTS | nodejs.org | `node -v` |
| Git | git-scm.com | `git --version` |
| MongoDB Community Server (tick "Install as a Service") | mongodb.com/try/download/community | MongoDB Compass connects to `mongodb://127.0.0.1:27017` |
| Expo Go app on your Android phone | Play Store | — |

### 2. Download the project
```bash
git clone https://github.com/wasikayani/crustline-app.git
cd crustline-app
npm install
cd server
npm install
```

### 3. Create the server settings file
In the `server` folder, copy `.env.example` to a new file named `.env` and fill it in:
```
PORT=5055
MONGO_URI=mongodb://127.0.0.1:27017/pizza_direct
JWT_SECRET=any-long-random-text-you-make-up
```
`.env` is never uploaded to GitHub, so each computer makes its own.

### 4. Load the demo data and start the server
```bash
npm run seed     # 18 menu items + demo users (run once)
npm start        # Server running on http://localhost:5055
```
Keep this window open.

### 5. Start the app (second window, project root)
```bash
npx expo start
```
Scan the QR code with **Expo Go**. The phone and laptop must be on the **same Wi-Fi**; the app finds the server by itself.

### Demo logins
| Role | Email | Password |
|---|---|---|
| Customer | customer@crustline.demo | customer123 |
| Manager | manager@crustline.demo | manager123 |

### Tests
```bash
npm test         # 4 suites, 42 tests (cart, orders, totals, rules)
```

### Build an Android APK (to install without Expo Go)
```bash
npx eas-cli login
npx eas-cli build -p android --profile preview
```
First time: answer **Yes** to create the project and to generate a keystore. After 10 to 20 minutes you get a link and QR code: open it on the phone, download the APK and allow "Install unknown apps". The APK still talks to the laptop server, so keep `npm start` running and stay on the same Wi-Fi.

### If something does not work
| Problem | Fix |
|---|---|
| App says it cannot reach the server | Same Wi-Fi? Server window still running? Allow **Node.js** through Windows Firewall on **Private** networks. |
| `MongooseServerSelectionError` | MongoDB service is not running: open *Services* and start **MongoDB**. |
| Port 5055 already in use | Another copy of the server is running; close it. |
| Login fails | Run `npm run seed` again in `server`. |

## A3 deliverables
| Item | Link |
|---|---|
| Android APK | [Download](https://expo.dev/accounts/wasikayani/projects/crustline-app/builds/3801901c-ae3b-4910-85f5-1bb90a1afa0e) |
| Demo video | *(added after recording)* |
| Report (PDF) | *(submitted on LMS)* |

## Built on
This project reuses our A2 restaurant app (server + database). For A3 we changed it into a pizza-shop app, switched prices to US dollars and added Pickup/Delivery ordering, Crust Club and one-tap Reorder.
