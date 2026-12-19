# swipe architecture

## Decisions

| Area | Choice | Why |
| --- | --- | --- |
| Backend | Spring Boot 4.2, Java 21, Spring MVC | Asked for by the team. |
| Data access | Spring `JdbcClient` and plain SQL | The schema is the product here (ledger, orders); SQL keeps every lock and constraint visible. |
| Database | Postgres 17 on Neon, project `carsi-marketplace`, database `swipe` | Existing Neon project; a separate database so the marketplace demo is untouched. |
| Migrations | Flyway (`backend/src/main/resources/db/migration`) | V1 schema, V2 services catalogue, V3 instruments. Runs on start. |
| Auth | Stateless JWT (HS256) via Spring Security resource server; BCrypt passwords | Guest first: every visitor gets an account at once; registering names it and keeps its data. |
| Web client | The approved prototypes, served by Spring Boot, with `api.js` in front | They already pass the 45 flow tests and the design-system standards. A native client (Expo) can use the same API later. |
| API docs | springdoc, `/api/docs` | |

## How the client and server split the work

Each app keeps one JSON document per user (`app_state`): addresses, baskets, watchlists, inbox, settings. The page paints at once from the device's copy, then `api.js` fetches the server copy and keeps them in step (revisions only move forward).

**Money never comes from the page.** Balances, investment cash and holdings live in the ledger (`accounts`, `ledger_entries`) and `positions`. Whatever a page saves, those fields are overwritten from the database (`ProtectedFields`) before storing and after reading. Every action that moves money calls the API first, and the page only continues when the server accepts it:

| Action | Endpoint | Server checks |
| --- | --- | --- |
| Place a services order | `POST /api/services/orders` | Items belong to the store and are in stock, option names and limits, per-item maximum, price from the catalogue, delivery, per-seller shipping, small-order, service and bag fees, tip from the allowed list, SWIPE50 once per service, total matches, pay at door only where allowed, balance |
| Cancel | `POST /api/services/orders/{id}/cancel` | Only before the store starts (first stage) or when scheduled; rides: free in the first 2 minutes, then ₺40 |
| Help refund | `POST /api/services/orders/{id}/refund` | Only items in the order, each once, never more than paid |
| Ride | `POST /api/services/rides`, `/rides/{id}/change` | Fare recomputed (distance, time, stops, type, surge), cash only for taxis, tip once |
| Transfer | `POST /api/finance/transfers` | Amount, IBAN mod-97, ₺100,000 FAST limit, balance |
| Bills, top-ups, QR, card top-up | `/api/finance/bills/{id}/pay`, `/topups`, `/qr`, `/add-money` | Bill amount from the database, pays once; top-up amounts and number format; QR ≤ ₺5,000; card top-ups ≤ ₺50,000 a day |
| Exchange | `POST /api/finance/exchange` | Server rates and spreads |
| Savings goals | `POST /api/finance/vaults/{id}/move` | Each goal is its own ledger account |
| Identity check | `POST /api/finance/verify` | T.C. identity number check digits |
| Invest order | `POST /api/invest/orders` | Server price, fractional rules, commission/spread, 10% price collar, buying power, holdings for sells |
| Crypto convert / send | `/api/invest/crypto/convert`, `/crypto/send` | Holdings, 0.5% spread, address length |
| Lira ↔ dollar | `/api/invest/cash/convert` | Server rate, 0.2% spread |
| Options, futures, IPO | `/api/invest/cash` | Kind, size, cash available. Contract pricing is still simulated in the page. |

Errors come back as RFC 9457 problems with `field` and a sentence; the page shows them under that field, the same way as its own checks.

## Data model (V1)

`users` · `app_state` · `accounts` (MAIN, INVEST, VAULT per currency) · `ledger_entries` (amount and balance after, every movement) · `service_configs`, `stores`, `items` · `service_orders`, `service_order_lines` · `bills` · `transfers` · `fx_trades` · `instruments` · `invest_orders` · `positions`.

## Still sample or simulated

- Prices, stores, instruments and FX rates are the prototype's sample values; there is no market data feed.
- No real payments, card issuing, KYC provider, order routing or crypto custody. Card payments are recorded, not charged.
- Options and futures prices, IPO allocation and round-ups are calculated in the page; the server only moves the cash.
- swipe+ membership is read from the page's state when pricing (not billed yet).
- `?demo=full` (services) seeds sample orders only in the browser; cancelling or refunding those does not move money.
- The super app home is static; it does not show live balances yet.

## Next

1. Deploy (Docker image on the EC2 server or a managed service) with `DATABASE_*` and `JWT_SECRET` set.
2. Native client with Expo against the same API.
3. Server-side order tracking (stages are still timed in the page) and push notifications.
